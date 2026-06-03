"""Resend email service for daily job digest. Gracefully no-ops if RESEND_API_KEY is missing."""
import os
import asyncio
import logging
from datetime import datetime, timezone

log = logging.getLogger("email")


def _enabled() -> bool:
    return bool(os.environ.get("RESEND_API_KEY"))


async def send_digest(recipient: str, kits: list[dict]) -> dict:
    """Send daily job digest email. Returns {sent: bool, reason?, id?}."""
    if not _enabled():
        return {"sent": False, "reason": "RESEND_API_KEY not configured"}
    if not recipient:
        return {"sent": False, "reason": "no recipient email"}
    if not kits:
        return {"sent": False, "reason": "no new kits to send"}

    import resend
    resend.api_key = os.environ["RESEND_API_KEY"]
    sender = os.environ.get("SENDER_EMAIL", "onboarding@resend.dev")

    html = _render_digest_html(kits)
    params = {
        "from": sender,
        "to": [recipient],
        "subject": f"CareerPilot AI: {len(kits)} new job matches ready to apply",
        "html": html,
    }
    try:
        result = await asyncio.to_thread(resend.Emails.send, params)
        return {"sent": True, "id": result.get("id")}
    except Exception as e:
        log.error(f"Resend error: {e}")
        return {"sent": False, "reason": str(e)}


def _render_digest_html(kits: list[dict]) -> str:
    rows = ""
    for k in kits[:10]:
        j = k.get("job") or {}
        rows += f"""
        <tr>
          <td style="padding:14px 0;border-bottom:1px solid #E4E4E7;">
            <div style="font-family:Arial,sans-serif;font-size:15px;font-weight:700;color:#09090B;">{j.get('title','Job')}</div>
            <div style="font-family:Arial,sans-serif;font-size:13px;color:#71717A;margin-top:2px;">
              {j.get('company','')} • {j.get('location','')} • <span style="background:#0033FF;color:#fff;padding:2px 6px;font-size:11px;">{j.get('source','')}</span>
            </div>
            <div style="margin-top:8px;">
              <span style="display:inline-block;background:#09090B;color:#fff;padding:4px 10px;font-family:monospace;font-size:12px;font-weight:700;">{j.get('match_overall',0)}% MATCH</span>
            </div>
          </td>
        </tr>"""
    return f"""
    <html><body style="margin:0;background:#FAFAFA;padding:24px;font-family:Arial,sans-serif;">
      <table width="600" align="center" cellpadding="0" cellspacing="0" style="background:#fff;border:1px solid #E4E4E7;">
        <tr><td style="padding:24px 28px;border-bottom:1px solid #E4E4E7;">
          <div style="font-size:11px;font-weight:700;letter-spacing:3px;color:#71717A;text-transform:uppercase;">CareerPilot AI</div>
          <div style="font-size:24px;font-weight:900;color:#09090B;margin-top:6px;">{len(kits)} new matches ready</div>
          <div style="font-size:13px;color:#71717A;margin-top:4px;">AI has tailored your resume + cover letter for each. Click below to review and apply.</div>
        </td></tr>
        <tr><td style="padding:8px 28px 20px 28px;">
          <table width="100%" cellpadding="0" cellspacing="0">{rows}</table>
          <div style="margin-top:24px;">
            <a href="#" style="display:inline-block;background:#0033FF;color:#fff;text-decoration:none;padding:12px 22px;font-weight:700;font-size:13px;">Open CareerPilot →</a>
          </div>
        </td></tr>
        <tr><td style="padding:18px 28px;background:#F4F4F5;font-size:11px;color:#71717A;font-family:monospace;">
          Daily digest • {datetime.now(timezone.utc).strftime('%d %b %Y')}
        </td></tr>
      </table>
    </body></html>
    """
