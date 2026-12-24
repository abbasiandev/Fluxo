from __future__ import annotations

import secrets
from typing import Optional

from app.db.client import execute
from app.schemas.schemas import TicketCreate, TicketMessageOut, TicketOut
from app.services.inquiry import _TRACKING_ALPHABET, normalize_phone

_TICKET_COLS = [
    "id",
    "ticket_code",
    "customer_phone",
    "tracking_code",
    "subject",
    "category",
    "status",
    "created_at",
    "updated_at",
]

_MESSAGE_COLS = [
    "id",
    "ticket_id",
    "sender",
    "body",
    "created_at",
]


def generate_ticket_code() -> str:
    return "TKT-" + "".join(secrets.choice(_TRACKING_ALPHABET) for _ in range(6))


def _row_to_ticket(row) -> TicketOut:
    data = dict(zip(_TICKET_COLS, row.values))
    return TicketOut(**data, messages=[])


def _attach_messages(tickets: list[TicketOut]) -> list[TicketOut]:
    if not tickets:
        return tickets
    ticket_ids = [t.id for t in tickets]
    placeholders = ",".join("?" for _ in ticket_ids)
    msg_rs = execute(
        f"""
        SELECT id, ticket_id, sender, body, created_at
        FROM ticket_messages
        WHERE ticket_id IN ({placeholders})
        ORDER BY id ASC
        """,
        ticket_ids,
    )
    grouped: dict[int, list[TicketMessageOut]] = {tid: [] for tid in ticket_ids}
    for row in msg_rs.rows:
        data = dict(zip(_MESSAGE_COLS, row.values))
        tid = data.pop("ticket_id")
        if tid in grouped:
            grouped[tid].append(TicketMessageOut(**data))
    for ticket in tickets:
        ticket.messages = grouped.get(ticket.id, [])
    return tickets


def _get_phone_for_telegram_id(telegram_id: int) -> Optional[str]:
    rs = execute("SELECT phone_number FROM users WHERE telegram_id = ?", [telegram_id])
    if not rs.rows:
        return None
    return normalize_phone(rs.rows[0].values[0])


class TicketService:
    def create(self, payload: TicketCreate, phone_override: Optional[str] = None) -> TicketOut:
        phone = normalize_phone(phone_override) or normalize_phone(payload.customer_phone)
        if not phone:
            raise ValueError("شماره موبایل معتبر برای ثبت تیکت الزامی است.")

        last_error: Optional[Exception] = None
        ticket: Optional[TicketOut] = None
        for _ in range(5):
            code = generate_ticket_code()
            try:
                rs = execute(
                    """
                    INSERT INTO support_tickets (
                        ticket_code, customer_phone, tracking_code, subject, category, status
                    )
                    VALUES (?, ?, ?, ?, ?, 'open')
                    RETURNING id, ticket_code, customer_phone, tracking_code, subject,
                              category, status, created_at, updated_at
                    """,
                    [code, phone, payload.tracking_code, payload.subject, payload.category],
                )
                if rs.rows:
                    ticket = _row_to_ticket(rs.rows[0])
                    break
            except Exception as err:
                last_error = err
                if "UNIQUE" not in str(err).upper() and "CONSTRAINT" not in str(err).upper():
                    raise

        if not ticket:
            raise RuntimeError(f"Failed to allocate unique ticket code: {last_error}")

        msg_rs = execute(
            """
            INSERT INTO ticket_messages (ticket_id, sender, body)
            VALUES (?, 'customer', ?)
            RETURNING id, sender, body, created_at
            """,
            [ticket.id, payload.message],
        )
        if msg_rs.rows:
            m = msg_rs.rows[0].values
            ticket.messages = [TicketMessageOut(id=m[0], sender=m[1], body=m[2], created_at=m[3])]
        return ticket

    def list_for_telegram_id(self, telegram_id: int) -> list[TicketOut]:
        rs = execute(
            """
            SELECT t.id, t.ticket_code, t.customer_phone, t.tracking_code, t.subject,
                   t.category, t.status, t.created_at, t.updated_at
            FROM support_tickets t
            JOIN users u ON u.phone_number = t.customer_phone
            WHERE u.telegram_id = ? AND u.phone_number IS NOT NULL
            ORDER BY t.updated_at DESC, t.id DESC
            LIMIT 50
            """,
            [telegram_id],
        )
        return _attach_messages([_row_to_ticket(r) for r in rs.rows])

    def track(self, ticket_code: str, phone: str) -> Optional[TicketOut]:
        clean_code = (ticket_code or "").strip().upper()
        norm_phone = normalize_phone(phone)
        if not clean_code or not norm_phone:
            return None
        rs = execute(
            """
            SELECT id, ticket_code, customer_phone, tracking_code, subject,
                   category, status, created_at, updated_at
            FROM support_tickets
            WHERE ticket_code = ?
            """,
            [clean_code],
        )
        if not rs.rows:
            return None
        ticket = _row_to_ticket(rs.rows[0])
        if normalize_phone(ticket.customer_phone) != norm_phone:
            return None
        return _attach_messages([ticket])[0]

    def reply_as_customer(self, ticket_code: str, telegram_id: int, body: str) -> Optional[TicketOut]:
        clean_code = (ticket_code or "").strip().upper()
        phone = _get_phone_for_telegram_id(telegram_id)
        if not clean_code or not phone:
            return None
        rs = execute(
            """
            SELECT id, ticket_code, customer_phone, tracking_code, subject,
                   category, status, created_at, updated_at
            FROM support_tickets
            WHERE ticket_code = ? AND customer_phone = ?
            """,
            [clean_code, phone],
        )
        if not rs.rows:
            return None
        ticket = _row_to_ticket(rs.rows[0])
        execute(
            """
            INSERT INTO ticket_messages (ticket_id, sender, body)
            VALUES (?, 'customer', ?)
            """,
            [ticket.id, body.strip()],
        )
        upd_rs = execute(
            """
            UPDATE support_tickets
            SET status = 'open', updated_at = datetime('now')
            WHERE id = ?
            RETURNING id, ticket_code, customer_phone, tracking_code, subject,
                      category, status, created_at, updated_at
            """,
            [ticket.id],
        )
        updated = _row_to_ticket(upd_rs.rows[0]) if upd_rs.rows else ticket
        return _attach_messages([updated])[0]

    def list_admin(
        self,
        status_filter: Optional[str] = None,
        search: Optional[str] = None,
        limit: int = 100,
    ) -> list[TicketOut]:
        safe_limit = max(1, min(int(limit), 200))
        clauses: list[str] = []
        args: list = []
        if status_filter and status_filter.strip():
            clauses.append("status = ?")
            args.append(status_filter.strip())
        if search and search.strip():
            q = f"%{search.strip()}%"
            q_upper = f"%{search.strip().upper()}%"
            clauses.append(
                "(UPPER(ticket_code) LIKE ? OR customer_phone LIKE ? OR UPPER(COALESCE(tracking_code, '')) LIKE ? OR LOWER(subject) LIKE LOWER(?))"
            )
            args.extend([q_upper, q, q_upper, q])
        where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        args.append(safe_limit)
        rs = execute(
            f"""
            SELECT id, ticket_code, customer_phone, tracking_code, subject,
                   category, status, created_at, updated_at
            FROM support_tickets
            {where_sql}
            ORDER BY
                CASE status
                    WHEN 'open' THEN 0
                    WHEN 'in_progress' THEN 1
                    WHEN 'answered' THEN 2
                    ELSE 3
                END ASC,
                updated_at DESC,
                id DESC
            LIMIT ?
            """,
            args,
        )
        return _attach_messages([_row_to_ticket(r) for r in rs.rows])

    def reply_as_admin(
        self,
        ticket_code: str,
        body: str,
        next_status: str = "answered",
    ) -> Optional[TicketOut]:
        clean_code = (ticket_code or "").strip().upper()
        if not clean_code:
            return None
        rs = execute(
            """
            SELECT id, ticket_code, customer_phone, tracking_code, subject,
                   category, status, created_at, updated_at
            FROM support_tickets
            WHERE ticket_code = ?
            """,
            [clean_code],
        )
        if not rs.rows:
            return None
        ticket = _row_to_ticket(rs.rows[0])
        execute(
            """
            INSERT INTO ticket_messages (ticket_id, sender, body)
            VALUES (?, 'admin', ?)
            """,
            [ticket.id, body.strip()],
        )
        upd_rs = execute(
            """
            UPDATE support_tickets
            SET status = ?, updated_at = datetime('now')
            WHERE id = ?
            RETURNING id, ticket_code, customer_phone, tracking_code, subject,
                      category, status, created_at, updated_at
            """,
            [next_status or "answered", ticket.id],
        )
        updated = _row_to_ticket(upd_rs.rows[0]) if upd_rs.rows else ticket
        return _attach_messages([updated])[0]

    def update_status_admin(self, ticket_code: str, next_status: str) -> Optional[TicketOut]:
        clean_code = (ticket_code or "").strip().upper()
        if not clean_code:
            return None
        rs = execute(
            """
            UPDATE support_tickets
            SET status = ?, updated_at = datetime('now')
            WHERE ticket_code = ?
            RETURNING id, ticket_code, customer_phone, tracking_code, subject,
                      category, status, created_at, updated_at
            """,
            [next_status, clean_code],
        )
        if not rs.rows:
            return None
        return _attach_messages([_row_to_ticket(rs.rows[0])])[0]
