# Ø®Ø·Ø© ØªØµÙ…ÙŠÙ… Ø¬Ø¯Ø§ÙˆÙ„ Ø­Ø³Ø§Ø¨Ø§Øª Ø§Ù„Ø¥Ø¯Ø§Ø±Ø© â€” `FEAT-ADM-001` (`ADM-DB-PLAN-01`)

**Ø§Ù„Ø­Ø§Ù„Ø©:** Ù…Ø³ÙˆØ¯Ø© Ø®Ø·Ø© ØªØµÙ…ÙŠÙ… ØªÙ‚Ù†ÙŠØ© â€” Ø¨Ø§Ù†ØªØ¸Ø§Ø± Ù…Ø±Ø§Ø¬Ø¹Ø© ÙˆØ§Ø¹ØªÙ…Ø§Ø¯ Ù…Ø§Ù„Ùƒ Ø§Ù„Ù…Ù†ØªØ¬ (Ø¨Ø¯ÙˆÙ† ØªÙ†ÙÙŠØ° Ø¨Ø±Ù…Ø¬ÙŠ Ø£Ùˆ ØªØ¹Ø¯ÙŠÙ„ Ø¹Ù„Ù‰ Ù‚Ø§Ø¹Ø¯Ø© Ø§Ù„Ø¨ÙŠØ§Ù†Ø§Øª)
**Ø§Ù„Ù…ÙŠØ²Ø©:** `FEAT-ADM-001` â€” ØªÙ‡ÙŠØ¦Ø© Ø§Ù„Ù…Ø¯ÙŠØ± Ø§Ù„Ø£Ø¹Ù„Ù‰ ÙˆØ¥Ø¯Ø§Ø±Ø© Ø­Ø³Ø§Ø¨Ø§Øª Ù…ÙˆØ¸ÙÙŠ Ø§Ù„Ø¥Ø¯Ø§Ø±Ø© ÙˆØµÙ„Ø§Ø­ÙŠØ§ØªÙ‡Ù…
**Ø§Ù„Ù…ÙˆØ¯ÙŠÙˆÙ„ Ø§Ù„Ù…Ø§Ù„Ùƒ:** `Administration` Â· **Ø§Ù„Ù…ÙˆØ¯ÙŠÙˆÙ„ Ø§Ù„Ù…Ø³Ø§Ù†Ø¯:** `Identity`

---

## 1. Commit SHA ÙˆØ§Ù„ÙØ±Ø¹ ÙˆÙ‚Ø§Ø¹Ø¯Ø© Ø§Ù„Ø¨ÙŠØ§Ù†Ø§Øª Ø§Ù„ØªÙŠ ÙÙØ­ØµØª

- **Ø§Ù„ÙØ±Ø¹ Ø§Ù„Ù…ÙØ­ÙˆØµ:** `feature/FEAT-ADM-001-admin-account-provisioning` (`2f6e45cc7fc674992751daf3c285e14e7590c04d`)
- **Ø§Ù„Ù…Ø±Ø¬Ø¹ Ø§Ù„Ù…ÙˆØ§Ø²ÙŠ Ù„Ù„ÙØ±Ø¹ Ø§Ù„Ø±Ø¦ÙŠØ³ÙŠ (`main`):** `2b1a87f2ef5ec7210d18eb590d9355b7dac233f2`
- **Ù‚Ø§Ø¹Ø¯Ø© Ø§Ù„Ø¨ÙŠØ§Ù†Ø§Øª Ø§Ù„Ø­ÙŠØ© Ø§Ù„Ù…ÙØ­ÙˆØµØ© (`BEGIN READ ONLY`):** `hamoola_dev` Ø¯Ø§Ø®Ù„ Ø­Ø§ÙˆÙŠØ© `hamoola-dev-postgres-1` (`PostgreSQL 18.7`)

---

## 2. Ù…Ù„Ø®Øµ Ø§Ù„Ø¨Ù†ÙŠØ© Ø§Ù„Ø­Ø§Ù„ÙŠØ© Ø°Ø§Øª Ø§Ù„ØµÙ„Ø©

### 2.1 ÙÙŠ `Identity` (`ApplicationIdentityDbContext` â€” Ù…Ø®Ø·Ø· `identity`ØŒ `21` Ø¬Ø¯ÙˆÙ„Ø§Ù‹)
- ÙŠÙØ­ÙØ¸ Ø­Ø³Ø§Ø¨ Ø¯Ø®ÙˆÙ„ Ø§Ù„Ø¥Ø¯Ø§Ø±Ø© Ø­Ø§Ù„ÙŠØ§Ù‹ ÙÙŠ **`identity."AspNetUsers"`** Ù†ÙØ³Ù‡Ø§ Ø§Ù„Ù…Ø³ØªØ®Ø¯Ù…Ø© Ù„Ù„Ù…Ø³ØªØ®Ø¯Ù…ÙŠÙ† Ø§Ù„Ø¹Ø§Ø¯ÙŠÙŠÙ† (Ø¯ÙˆÙ† `UNIQUE` Ø¹Ù„Ù‰ `NormalizedEmail`ØŒ ÙˆÙ…Ø¹ ØªØ³Ø¬ÙŠÙ„ Ø¯Ø®ÙˆÙ„ ÙŠØ¹ØªÙ…Ø¯ `PhoneNumber` ÙÙŠ [LoginRequest.cs](../../../Hamoola-Backend/Backend/Modules/Identity/Application/Features/Authentication/DTOs/LoginRequest.cs)).
- ØªÙØ­Ù…Ù‘Ù„ Ø§Ù„Ø£Ø¯ÙˆØ§Ø± Ø§Ù„Ø¥Ø¯Ø§Ø±ÙŠØ© Ù…Ù† Ù…Ù„Ù Ø§Ù„Ø¥Ø¹Ø¯Ø§Ø¯Ø§Øª `IdentityAuthorization:RoleAssignments` Ø¹Ø¨Ø± [ConfiguredIdentityRoleAssignments.cs](../../../Hamoola-Backend/Backend/Modules/Identity/Infrastructure/ConfiguredIdentityRoleAssignments.cs)Ø› Ø¨ÙŠÙ†Ù…Ø§ Ø¬Ø¯Ø§ÙˆÙ„ `AspNetRoles` Ùˆ`AspNetUserRoles` Ùˆ`AspNetRoleClaims` Ùˆ`AspNetUserClaims` ÙØ§Ø±ØºØ© ÙˆØºÙŠØ± Ù…Ø³ØªØ®Ø¯Ù…Ø© Ø¨Ø±Ù…Ø¬ÙŠØ§Ù‹.
- ØªÙØµØ¯Ø± Ø§Ù„Ø¬Ù„Ø³Ø§Øª Ø§Ù„Ø¥Ø¯Ø§Ø±ÙŠØ© Ø­Ø§Ù„ÙŠØ§Ù‹ ÙÙŠ `identity.user_sessions` (Ø¹Ø¨Ø± `IsAdministrativeSession = true`) ÙˆØªØ±ØªØ¨Ø· Ø¨Ù€ `identity.refresh_tokens` (Ø§Ù„ØªÙŠ ØªÙ…Ù„Ùƒ FK `session_id -> identity.user_sessions(id) ON DELETE CASCADE`).

### 2.2 ÙÙŠ `Administration` (`AdministrationDbContext` â€” Ù…Ø®Ø·Ø· `administration`ØŒ `10` Ø¬Ø¯Ø§ÙˆÙ„)
- ÙŠØ­ØªÙˆÙŠ Ø¹Ù„Ù‰ `admin_audit_logs`, `admin_override_operations`, `document_audit_records`, `rejection_reason_items`, `system_settings`, `vehicle_combination_compatibility_reviews`, `verification_cases`, `verification_claims`, `verification_decisions`.
- **Ù„Ø§ ÙŠÙˆØ¬Ø¯ Ø£ÙŠ Ø¬Ø¯ÙˆÙ„ Ù„Ù„Ù…ÙˆØ¸ÙÙŠÙ† Ø§Ù„Ø¥Ø¯Ø§Ø±ÙŠÙŠÙ† Ø£Ùˆ Ø¥Ø³Ù†Ø§Ø¯ Ø£Ø¯ÙˆØ§Ø±Ù‡Ù… Ø£Ùˆ ØªØ®ØµØµØ§Øª `VerificationReviewer`**.
- ÙŠØ±Ø¨Ø· `admin_audit_logs` Ùˆ`verification_claims` Ø£Ø­Ø¯Ø§Ø« Ø§Ù„Ø¥Ø¯Ø§Ø±Ø© Ø¨Ù…Ø¹Ø±Ù Ø§Ù„Ù…Ù†ÙØ° (`performed_by_user_id`, `claimed_by_admin_id`) Ø¯ÙˆÙ† FK Ø¹Ø§Ø¨Ø± Ù„Ù„Ù…Ø®Ø·Ø·Ø§Øª.

### 2.3 Ø­Ø§Ù„Ø© `hamoola_dev` Ø§Ù„Ø­ÙŠØ©
- Ù…ØªØ·Ø§Ø¨Ù‚Ø© `100%` Ù…Ø¹ Ø¢Ø®Ø± Migrations ÙÙŠ Ø§Ù„Ù…Ø³ØªÙˆØ¯Ø¹ (`29` Migration Ù…Ø·Ø¨Ù‚Ø©)ØŒ ÙˆØ¬Ù…ÙŠØ¹ Ø¬Ø¯Ø§ÙˆÙ„ Ø§Ù„Ù…Ø³ØªØ®Ø¯Ù…ÙŠÙ† ÙˆØ§Ù„Ø£Ø¯ÙˆØ§Ø± ÙˆØ§Ù„ØªØ¯Ù‚ÙŠÙ‚ ÙØ§Ø±ØºØ© (`0` ØµÙÙˆÙ Ø¨Ø¹Ø¯ `Clean-Slate`).

---

## 3. Ø§Ù„Ø¬Ø¯Ø§ÙˆÙ„ Ø§Ù„Ù…Ù‚ØªØ±Ø­Ø© ÙˆØ³Ø¨Ø¨ Ø§Ù„Ø­Ø§Ø¬Ø© Ø¥Ù„Ù‰ ÙƒÙ„ Ø¬Ø¯ÙˆÙ„

| # | Ø§Ù„Ù…Ø®Ø·Ø· ÙˆØ§Ù„Ø¬Ø¯ÙˆÙ„ | Ø§Ù„Ù…ÙˆØ¯ÙŠÙˆÙ„ Ø§Ù„Ù…Ø§Ù„Ùƒ | Ø§Ù„Ù†ÙˆØ¹ | Ø³Ø¨Ø¨ Ø§Ù„Ø­Ø§Ø¬Ø© |
|---|---|---|---|---|
| 1 | `identity.admin_accounts` | `Identity` | Ø¬Ø¯ÙˆÙ„ Ø¬Ø¯ÙŠØ¯ | Ø­ÙØ¸ Ø¨ÙŠØ§Ù†Ø§Øª Ø§Ø¹ØªÙ…Ø§Ø¯ Ø§Ù„Ø¯Ø®ÙˆÙ„ Ø§Ù„Ø¥Ø¯Ø§Ø±ÙŠØ© Ø§Ù„Ù…Ø³ØªÙ‚Ù„Ø© (`Email`, `PasswordHash`, `SecurityStamp`, `IsEnabled`) Ø¯ÙˆÙ† Ù…Ø´Ø§Ø±ÙƒØ© `AspNetUsers` Ø£Ùˆ ØªÙ‚ÙŠÙŠØ¯ Ø§Ù„ØªÙØ±Ø¯ Ù…Ø¹ Ø§Ù„Ù…Ø³ØªØ®Ø¯Ù…ÙŠÙ† Ø§Ù„Ø¹Ø§Ø¯ÙŠÙŠÙ† (`ADM-001-DEC-07`). |
| 2 | `identity.admin_bootstrap_state` | `Identity` | Ø¬Ø¯ÙˆÙ„ Ø¬Ø¯ÙŠØ¯ | Ø³Ø¬Ù„ Ø£Ø­Ø§Ø¯ÙŠ Ø§Ù„ØµÙ (`id = 1`) ÙŠØ¶Ù…Ù† ØªÙ†ÙÙŠØ° ØªÙ‡ÙŠØ¦Ø© Ø£ÙˆÙ„ `SuperAdmin` Ù„Ù…Ø±Ø© ÙˆØ§Ø­Ø¯Ø© ÙˆØ¥ØºÙ„Ø§Ù‚Ù‡Ø§ Ù†Ù‡Ø§Ø¦ÙŠØ§Ù‹ Ø­ØªÙ‰ Ù„Ùˆ Ø¹ÙØ·Ù‘Ù„ Ø§Ù„Ø­Ø³Ø§Ø¨ Ø£Ùˆ Ø£ÙØ²ÙŠÙ„ Ù„Ø§Ø­Ù‚Ø§Ù‹ (`ADM-001-DEC-01`). |
| 3 | `identity.admin_sessions` | `Identity` | Ø¬Ø¯ÙˆÙ„ Ø¬Ø¯ÙŠØ¯ | Ø­ÙØ¸ Ø¬Ù„Ø³Ø§Øª Ø¯Ø®ÙˆÙ„ `AdminWeb` Ø¶Ù…Ù† `Admin Scope` Ø¨ØµÙˆØ±Ø© Ù…Ø³ØªÙ‚Ù„Ø© ØªÙ…Ø§Ù…Ø§Ù‹ Ø¹Ù† `identity.user_sessions` Ø¯ÙˆÙ† ÙƒØ³Ø± Ù‚ÙŠÙˆØ¯ Ø§Ù„Ø£Ø¬Ù‡Ø²Ø© Ø§Ù„Ù…ÙˆØ«ÙˆÙ‚Ø© Ø£Ùˆ Ø§Ù„Ù…Ø³ØªØ®Ø¯Ù…ÙŠÙ† Ø§Ù„Ø¹Ø§Ø¯ÙŠÙŠÙ†. |
| 4 | `identity.admin_refresh_tokens` | `Identity` | Ø¬Ø¯ÙˆÙ„ Ø¬Ø¯ÙŠØ¯ | Ø­ÙØ¸ Ø±Ù…ÙˆØ² Ø§Ù„ØªØ­Ø¯ÙŠØ« Ø§Ù„Ø®Ø§ØµØ© Ø¨Ø¬Ù„Ø³Ø§Øª Ø§Ù„Ø¥Ø¯Ø§Ø±Ø© Ù…Ø¹ ØªØ¯ÙˆÙŠØ± Ø§Ù„Ø±Ù…ÙˆØ² ÙˆØ§ÙƒØªØ´Ø§Ù Ø¥Ø¹Ø§Ø¯Ø© Ø§Ù„Ø§Ø³ØªØ®Ø¯Ø§Ù…ØŒ Ù„Ø£Ù† `identity.refresh_tokens` Ù…Ø±ØªØ¨Ø·Ø© Ø¨Ù…ÙØªØ§Ø­ Ø£Ø¬Ù†Ø¨ÙŠ Ù…Ø¨Ø§Ø´Ø± (`FK`) Ø¨Ù€ `identity.user_sessions(id)`. |
| 5 | `administration.admin_employees` | `Administration` | Ø¬Ø¯ÙˆÙ„ Ø¬Ø¯ÙŠØ¯ | Ø³Ø¬Ù„ Ø§Ù„Ù…ÙˆØ¸Ù Ø§Ù„Ø¥Ø¯Ø§Ø±ÙŠ Ø§Ù„Ø£Ø¯Ù†Ù‰ (`admin_account_id`, `is_active`, Ø¨ÙŠØ§Ù†Ø§Øª Ø§Ù„Ø¥Ù†Ø´Ø§Ø¡ ÙˆØ§Ù„ØªØ¹Ø·ÙŠÙ„) Ø¯ÙˆÙ† Ø£ÙŠ Ù…Ù„Ù Ø´Ø®ØµÙŠ ØªÙØµÙŠÙ„ÙŠ (`ADM-001-DEC-04`, `ADM-001-DEC-05`). |
| 6 | `administration.admin_employee_role_assignments` | `Administration` | Ø¬Ø¯ÙˆÙ„ Ø¬Ø¯ÙŠØ¯ | Ø­ÙØ¸ Ø§Ù„Ø¯ÙˆØ± Ø§Ù„Ø¥Ø¯Ø§Ø±ÙŠ Ø§Ù„ÙˆØ§Ø­Ø¯ Ù„ÙƒÙ„ Ù…ÙˆØ¸Ù ÙˆØªØ®ØµØµ `VerificationReviewer` Ø§Ù„ÙˆØ§Ø­Ø¯ Ø¹Ù†Ø¯ Ø§Ù†Ø·Ø¨Ø§Ù‚Ù‡ØŒ ÙˆÙØ±Ø¶ ØªÙØ±Ø¯ `SuperAdmin` Ø¹Ù„Ù‰ Ù…Ø³ØªÙˆÙ‰ Ø§Ù„Ø¨ÙŠØ§Ù†Ø§Øª (`ADM-001-DEC-03`, `ADM-001-DEC-06`, `ADM-001-DEC-12`). |

### Ù‚Ø±Ø§Ø± Ø¹Ø¯Ù… Ø¥Ù†Ø´Ø§Ø¡ `administration.admin_role_permissions` ÙÙŠ Ù‡Ø°Ù‡ Ø§Ù„Ù…Ø±Ø­Ù„Ø©
- ÙˆÙÙ‚ Ø§Ù„ØªÙ†Ø¨ÙŠÙ‡ Ø§Ù„Ø¥Ù„Ø²Ø§Ù…ÙŠ ÙˆÙ…Ø§ Ø«Ø¨Øª Ù…Ù† Ø§Ù„Ø¬Ø±Ø¯ (`DECISION-BASELINE-REVIEW.md` Â§3.3 Ùˆ`INDEX.md:92`): Ù„Ù… ØªÙØ­Ø³Ù… Ø¨Ø¹Ø¯ Ù…ØµÙÙˆÙØ© Ø§Ù„ØµÙ„Ø§Ø­ÙŠØ§Øª Ø§Ù„ØªÙØµÙŠÙ„ÙŠØ© (`BE-REVIEW-18` / `MASTER-REVIEW-01`)ØŒ ÙˆÙ‚Ø¯ Ø­Ø³Ù… `ADM-001-DEC-09` Ø£Ù† Ø¥Ø³Ù†Ø§Ø¯ Ø§Ù„ØµÙ„Ø§Ø­ÙŠØ§Øª ÙŠØªÙ… Ø¹Ø¨Ø± **Ø§Ù„Ø¯ÙˆØ± Ø§Ù„ÙˆØ§Ø­Ø¯ ÙÙ‚Ø·** Ø¯ÙˆÙ† ØµÙ„Ø§Ø­ÙŠØ§Øª ÙØ±Ø¯ÙŠØ©ØŒ Ù…Ø¹ ØªØ·Ø¨ÙŠÙ‚ `AD-048 Default Deny` ÙÙŠ Ø³ÙŠØ§Ø³Ø§Øª Ø§Ù„Ø®Ø§Ø¯Ù….
- **Ù„Ø°Ù„Ùƒ Ù„Ø§ ÙŠÙÙ†Ø´Ø£ Ø¬Ø¯ÙˆÙ„ `admin_role_permissions` Ø§Ù„Ø¢Ù†** Ù„ØªØ¬Ù†Ø¨ Ø§Ø®ØªØ±Ø§Ø¹ ØµÙ„Ø§Ø­ÙŠØ§Øª ØºÙŠØ± Ù…Ø¹ØªÙ…Ø¯Ø©. ÙˆØ¥Ø°Ø§ Ø§Ø¹ØªÙ…Ø¯ Ù…Ø§Ù„Ùƒ Ø§Ù„Ù…Ù†ØªØ¬ Ù„Ø§Ø­Ù‚Ø§Ù‹ ÙƒØªØ§Ù„ÙˆØ¬ ØµÙ„Ø§Ø­ÙŠØ§Øª ØªÙØµÙŠÙ„ÙŠØ§Ù‹ Ù…Ø­ÙÙˆØ¸Ø§Ù‹ ÙÙŠ Ø§Ù„Ù‚Ø§Ø¹Ø¯Ø©ØŒ ÙŠÙ…ÙƒÙ† Ø¥Ø¶Ø§ÙØªÙ‡ ÙÙŠ Ø­Ø²Ù…Ø© Ù…Ø³ØªÙ‚Ù„Ø© Ø¯ÙˆÙ† ØªØ¹Ø¯ÙŠÙ„ `admin_employees` Ø£Ùˆ `admin_employee_role_assignments`.

---

## 4. Ù…ÙˆØ§ØµÙØ§Øª Ø§Ù„Ø£Ø¹Ù…Ø¯Ø© ÙˆØ§Ù„Ù‚ÙŠÙˆØ¯ ÙˆØ§Ù„ÙÙ‡Ø§Ø±Ø³

### 4.1 Ø¬Ø¯ÙˆÙ„ `identity.admin_accounts` *(Ø¬Ø¯ÙŠØ¯ â€” `Identity`)*
- **Ø§Ù„ØºØ±Ø¶ Ø§Ù„ÙˆØ¸ÙŠÙÙŠ:** Ù…ØµØ¯Ø± Ø§Ù„Ø­Ù‚ÙŠÙ‚Ø© Ù„Ø¨ÙŠØ§Ù†Ø§Øª Ø§Ø¹ØªÙ…Ø§Ø¯ Ø§Ù„Ø¯Ø®ÙˆÙ„ Ø§Ù„Ø¥Ø¯Ø§Ø±ÙŠ Ø¨Ø§Ù„Ø¨Ø±ÙŠØ¯ Ø§Ù„Ø¥Ù„ÙƒØªØ±ÙˆÙ†ÙŠ Ø§Ù„ÙØ±ÙŠØ¯ ÙˆÙƒÙ„Ù…Ø© Ø§Ù„Ù…Ø±ÙˆØ± Ø§Ù„Ù…Ø¬Ø²Ø£Ø© ÙˆØ­Ø§Ù„Ø© ØµÙ„Ø§Ø­ÙŠØ© Ø§Ù„Ø¯Ø®ÙˆÙ„ Ø¹Ù„Ù‰ Ù…Ø³ØªÙˆÙ‰ Ø§Ù„Ù‡ÙˆÙŠØ©.
- **Ø§Ù„Ù…ÙØªØ§Ø­ Ø§Ù„Ø£Ø³Ø§Ø³ÙŠ:** `PK_admin_accounts` Ø¹Ù„Ù‰ `id`.
- **Ø§Ù„Ù…ÙØ§ØªÙŠØ­ Ø§Ù„Ø£Ø¬Ù†Ø¨ÙŠØ©:** Ù„Ø§ ÙŠÙˆØ¬Ø¯.

| Ø§Ù„Ø¹Ù…ÙˆØ¯ | Ù†ÙˆØ¹ PostgreSQL / EF Core | NULL | Ø§Ù„Ù‚ÙŠÙ…Ø© Ø§Ù„Ø§ÙØªØ±Ø§Ø¶ÙŠØ© | Ø§Ù„ÙˆØµÙ |
|---|---|---|---|---|
| `id` | `uuid` | `NO` | â€” | Ø§Ù„Ù…Ø¹Ø±Ù Ø§Ù„ÙØ±ÙŠØ¯ Ù„Ø­Ø³Ø§Ø¨ Ø§Ù„Ø¯Ø®ÙˆÙ„ Ø§Ù„Ø¥Ø¯Ø§Ø±ÙŠ (`AdminAccountId`). |
| `email` | `character varying(256)` | `NO` | â€” | Ø§Ù„Ø¨Ø±ÙŠØ¯ Ø§Ù„Ø¥Ù„ÙƒØªØ±ÙˆÙ†ÙŠ Ø§Ù„Ø¥Ø¯Ø§Ø±ÙŠ ÙƒÙ…Ø§ Ø£ÙØ¯Ø®Ù„. |
| `normalized_email` | `character varying(256)` | `NO` | â€” | Ø§Ù„Ø¨Ø±ÙŠØ¯ Ø§Ù„Ù…ÙˆØ­Ù‘Ø¯ Ø¨Ø§Ù„Ø£Ø­Ø±Ù Ø§Ù„ÙƒØ¨ÙŠØ±Ø©/Ø§Ù„Ù…Ø·Ø¨Ù‘Ø¹Ø© Ù„ÙØ±Ø¶ Ø§Ù„ØªÙØ±Ø¯ ÙˆØ§Ù„Ø¨Ø­Ø«. |
| `password_hash` | `text` | `NO` | â€” | ØªØ¬Ø²Ø¦Ø© ÙƒÙ„Ù…Ø© Ø§Ù„Ù…Ø±ÙˆØ± Ø§Ù„Ø¢Ù…Ù†Ø© (`PasswordHasher`)Ø› Ù„Ø§ ÙŠÙØ®Ø²Ù† Ø§Ù„Ù†Øµ Ø§Ù„ØµØ±ÙŠØ­. |
| `security_stamp` | `character varying(64)` | `NO` | â€” | Ø®ØªÙ… Ø£Ù…Ù†ÙŠ ÙŠØªØºÙŠØ± Ø¹Ù†Ø¯ Ø¥Ø¹Ø§Ø¯Ø© ØªØ¹ÙŠÙŠÙ† ÙƒÙ„Ù…Ø© Ø§Ù„Ù…Ø±ÙˆØ± Ø£Ùˆ Ø§Ù„ØªØ¹Ø·ÙŠÙ„ Ø£Ùˆ ØªØºÙŠÙŠØ± Ø§Ù„Ø¯ÙˆØ± Ù„Ø¥Ø³Ù‚Ø§Ø· Ø§Ù„ØªÙˆÙƒÙ†Ø§Øª ÙÙˆØ±Ø§Ù‹. |
| `concurrency_stamp` | `character varying(64)` | `NO` | â€” | Ø®ØªÙ… Ø§Ù„ØªØ²Ø§Ù…Ù† Ù„Ù„ØªØ­Ø¯ÙŠØ«Ø§Øª Ø§Ù„Ù…ØªØ²Ø§Ù…Ù†Ø©. |
| `is_enabled` | `boolean` | `NO` | `true` | Ù‡Ù„ Ø­Ø³Ø§Ø¨ Ø§Ù„Ø¯Ø®ÙˆÙ„ Ù…ÙØ¹Ù‘Ù„ Ø£Ù…Ù†ÙŠØ§Ù‹ ÙÙŠ `Identity`. |
| `failed_login_count` | `integer` | `NO` | `0` | Ø¹Ø¯Ø§Ø¯ Ù…Ø­Ø§ÙˆÙ„Ø§Øª Ø§Ù„Ø¯Ø®ÙˆÙ„ Ø§Ù„ÙØ§Ø´Ù„Ø©. |
| `lockout_end_utc` | `timestamp with time zone` | `YES` | `NULL` | Ù†Ù‡Ø§ÙŠØ© Ø§Ù„Ù‚ÙÙ„ Ø§Ù„Ù…Ø¤Ù‚Øª Ø¹Ù†Ø¯ ØªØ¬Ø§ÙˆØ² Ø­Ø¯ Ø§Ù„Ù…Ø­Ø§ÙˆÙ„Ø§Øª Ø§Ù„ÙØ§Ø´Ù„Ø©. |
| `is_bootstrap_super_admin` | `boolean` | `NO` | `false` | ÙŠÙ…ÙŠØ² Ø­Ø³Ø§Ø¨ Ø§Ù„Ù€ `SuperAdmin` Ø§Ù„ÙˆØ­ÙŠØ¯ Ø§Ù„Ù…Ù†Ø´Ø£ Ø¨Ø§Ù„ØªÙ‡ÙŠØ¦Ø© Ø§Ù„Ø£ÙˆÙ„ÙŠØ©. |
| `password_updated_at_utc` | `timestamp with time zone` | `NO` | â€” | Ø¢Ø®Ø± ÙˆÙ‚Øª Ù„ØªØ¹ÙŠÙŠÙ†/Ø¥Ø¹Ø§Ø¯Ø© ØªØ¹ÙŠÙŠÙ† ÙƒÙ„Ù…Ø© Ø§Ù„Ù…Ø±ÙˆØ±. |
| `created_at_utc` | `timestamp with time zone` | `NO` | â€” | ÙˆÙ‚Øª Ø§Ù„Ø¥Ù†Ø´Ø§Ø¡. |
| `updated_at_utc` | `timestamp with time zone` | `NO` | â€” | ÙˆÙ‚Øª Ø¢Ø®Ø± ØªØ­Ø¯ÙŠØ«. |

- **Ø§Ù„ÙÙ‡Ø§Ø±Ø³ ÙˆØ§Ù„Ù‚ÙŠÙˆØ¯:**
  - `ux_admin_accounts_normalized_email`: `UNIQUE` Ø¹Ù„Ù‰ `(normalized_email)` â€” Ø¶Ù…Ø§Ù† ØªÙØ±Ø¯ Ø§Ù„Ø¨Ø±ÙŠØ¯ Ø¯Ø§Ø®Ù„ Ù…Ù†Ø¸ÙˆÙ…Ø© Ø§Ù„Ø¥Ø¯Ø§Ø±Ø© (`ADM-001-DEC-07`).
  - `ux_admin_accounts_single_bootstrap_super_admin`: `UNIQUE` Ø¬Ø²Ø¦ÙŠ Ø¹Ù„Ù‰ `(is_bootstrap_super_admin)` Ø¨Ø´Ø±Ø· `is_bootstrap_super_admin = TRUE` â€” Ø¶Ù…Ø§Ù† ÙˆØ¬ÙˆØ¯ Ø­Ø³Ø§Ø¨ ØªÙ‡ÙŠØ¦Ø© ÙˆØ§Ø­Ø¯ Ø¹Ù„Ù‰ Ø§Ù„Ø£ÙƒØ«Ø± (`ADM-001-DEC-01`).
  - `chk_admin_accounts_failed_login_count`: `CHECK (failed_login_count >= 0)`.
  - `chk_admin_accounts_email_not_blank`: `CHECK (btrim(email) <> '' AND btrim(normalized_email) <> '')`.

---

### 4.2 Ø¬Ø¯ÙˆÙ„ `identity.admin_bootstrap_state` *(Ø¬Ø¯ÙŠØ¯ â€” `Identity`)*
- **Ø§Ù„ØºØ±Ø¶ Ø§Ù„ÙˆØ¸ÙŠÙÙŠ:** Ù‚ÙÙ„ Ø£Ø­Ø§Ø¯ÙŠ Ø§Ù„ØµÙ ÙŠØ«Ø¨Øª Ø¥ØªÙ…Ø§Ù… ØªÙ‡ÙŠØ¦Ø© Ø£ÙˆÙ„ `SuperAdmin` ÙˆÙŠÙ…Ù†Ø¹ Ø¥Ø¹Ø§Ø¯Ø© ÙØªØ­ Bootstrap Ù†Ù‡Ø§Ø¦ÙŠØ§Ù‹.
- **Ø§Ù„Ù…ÙØªØ§Ø­ Ø§Ù„Ø£Ø³Ø§Ø³ÙŠ:** `PK_admin_bootstrap_state` Ø¹Ù„Ù‰ `id`.
- **Ø§Ù„Ù…ÙØ§ØªÙŠØ­ Ø§Ù„Ø£Ø¬Ù†Ø¨ÙŠØ©:** `FK_admin_bootstrap_state_admin_accounts_bootstrap_admin_account_id` (`bootstrap_admin_account_id` -> `identity.admin_accounts(id)`, `ON DELETE RESTRICT`).

| Ø§Ù„Ø¹Ù…ÙˆØ¯ | Ù†ÙˆØ¹ PostgreSQL / EF Core | NULL | Ø§Ù„Ù‚ÙŠÙ…Ø© Ø§Ù„Ø§ÙØªØ±Ø§Ø¶ÙŠØ© | Ø§Ù„ÙˆØµÙ |
|---|---|---|---|---|
| `id` | `smallint` | `NO` | `1` | Ù…Ø¹Ø±Ù Ø«Ø§Ø¨Øª Ø¨Ù‚ÙŠÙ…Ø© `1` ÙÙ‚Ø· Ù„ÙØ±Ø¶ ØµÙ ÙˆØ§Ø­Ø¯ ÙÙŠ Ø§Ù„Ø¬Ø¯ÙˆÙ„. |
| `is_completed` | `boolean` | `NO` | `false` | ÙŠØªØ­ÙˆÙ„ Ø¥Ù„Ù‰ `true` ÙÙˆØ± Ù†Ø¬Ø§Ø­ ØªÙ‡ÙŠØ¦Ø© Ø£ÙˆÙ„ `SuperAdmin` ÙˆÙ„Ø§ ÙŠØ¹ÙˆØ¯ Ø¥Ù„Ù‰ `false`. |
| `bootstrap_admin_account_id` | `uuid` | `YES` | `NULL` | Ù…Ø±Ø¬Ø¹ Ø­Ø³Ø§Ø¨ Ø§Ù„ØªÙ‡ÙŠØ¦Ø© Ø§Ù„Ø£ÙˆÙ„ Ø¯Ø§Ø®Ù„ `identity.admin_accounts`. |
| `completed_at_utc` | `timestamp with time zone` | `YES` | `NULL` | ÙˆÙ‚Øª Ø¥ØªÙ…Ø§Ù… Ø§Ù„ØªÙ‡ÙŠØ¦Ø©. |
| `completed_by` | `character varying(150)` | `YES` | `NULL` | ÙˆØµÙ Ø§Ù„Ø¥Ø¬Ø±Ø§Ø¡/Ø§Ù„Ù…Ù†ÙØ° Ø§Ù„ØªÙ‚Ù†ÙŠ Ù„Ù„ØªÙ‡ÙŠØ¦Ø© Ø§Ù„Ø£ÙˆÙ„ÙŠØ©. |

- **Ø§Ù„Ù‚ÙŠÙˆØ¯:**
  - `chk_admin_bootstrap_state_singleton`: `CHECK (id = 1)`.
  - `chk_admin_bootstrap_state_completion_sync`: `CHECK ((is_completed = FALSE AND bootstrap_admin_account_id IS NULL AND completed_at_utc IS NULL) OR (is_completed = TRUE AND bootstrap_admin_account_id IS NOT NULL AND completed_at_utc IS NOT NULL))`.

---

### 4.3 Ø¬Ø¯ÙˆÙ„ `identity.admin_sessions` *(Ø¬Ø¯ÙŠØ¯ â€” `Identity`)*
- **Ø§Ù„ØºØ±Ø¶ Ø§Ù„ÙˆØ¸ÙŠÙÙŠ:** Ø¥Ø¯Ø§Ø±Ø© Ø¬Ù„Ø³Ø§Øª Ø¯Ø®ÙˆÙ„ `AdminWeb` Ø¶Ù…Ù† `Admin Scope` Ø¨ØµÙˆØ±Ø© Ù…Ø³ØªÙ‚Ù„Ø© Ø¹Ù† `identity.user_sessions`.
- **Ø§Ù„Ù…ÙØªØ§Ø­ Ø§Ù„Ø£Ø³Ø§Ø³ÙŠ:** `PK_admin_sessions` Ø¹Ù„Ù‰ `id`.
- **Ø§Ù„Ù…ÙØ§ØªÙŠØ­ Ø§Ù„Ø£Ø¬Ù†Ø¨ÙŠØ©:** `FK_admin_sessions_admin_accounts_admin_account_id` (`admin_account_id` -> `identity.admin_accounts(id)`, `ON DELETE CASCADE`).

| Ø§Ù„Ø¹Ù…ÙˆØ¯ | Ù†ÙˆØ¹ PostgreSQL / EF Core | NULL | Ø§Ù„Ù‚ÙŠÙ…Ø© Ø§Ù„Ø§ÙØªØ±Ø§Ø¶ÙŠØ© | Ø§Ù„ÙˆØµÙ |
|---|---|---|---|---|
| `id` | `uuid` | `NO` | â€” | Ù…Ø¹Ø±Ù Ø§Ù„Ø¬Ù„Ø³Ø© Ø§Ù„Ø¥Ø¯Ø§Ø±ÙŠØ© (`sid` ÙÙŠ JWT). |
| `admin_account_id` | `uuid` | `NO` | â€” | Ø§Ù„Ø­Ø³Ø§Ø¨ Ø§Ù„Ø¥Ø¯Ø§Ø±ÙŠ ØµØ§Ø­Ø¨ Ø§Ù„Ø¬Ù„Ø³Ø©. |
| `ip_address` | `character varying(50)` | `YES` | `NULL` | Ø¹Ù†ÙˆØ§Ù† IP Ù„Ù„Ø·Ù„Ø¨. |
| `user_agent` | `character varying(500)` | `YES` | `NULL` | ÙˆÙƒÙŠÙ„ Ø§Ù„Ù…ØªØµÙØ­. |
| `is_active` | `boolean` | `NO` | `true` | Ù‡Ù„ Ø§Ù„Ø¬Ù„Ø³Ø© Ù†Ø´Ø·Ø© Ø­Ø§Ù„ÙŠØ§Ù‹. |
| `created_at_utc` | `timestamp with time zone` | `NO` | â€” | ÙˆÙ‚Øª Ø¥Ù†Ø´Ø§Ø¡ Ø§Ù„Ø¬Ù„Ø³Ø©. |
| `last_activity_at_utc` | `timestamp with time zone` | `NO` | â€” | Ø¢Ø®Ø± Ù†Ø´Ø§Ø· Ù…ØµØ§Ø¯Ù‚Ø©/ØªØ¬Ø¯ÙŠØ¯. |
| `expires_at_utc` | `timestamp with time zone` | `NO` | â€” | ÙˆÙ‚Øª Ø§Ù†ØªÙ‡Ø§Ø¡ ØµÙ„Ø§Ø­ÙŠØ© Ø§Ù„Ø¬Ù„Ø³Ø©. |
| `refresh_token_expires_at_utc` | `timestamp with time zone` | `NO` | â€” | ÙˆÙ‚Øª Ø§Ù†ØªÙ‡Ø§Ø¡ ØµÙ„Ø§Ø­ÙŠØ© Ø±Ù…Ø² Ø§Ù„ØªØ­Ø¯ÙŠØ«. |
| `revoked_at_utc` | `timestamp with time zone` | `YES` | `NULL` | ÙˆÙ‚Øª Ø¥Ø¨Ø·Ø§Ù„ Ø§Ù„Ø¬Ù„Ø³Ø© Ø§Ù„ÙÙˆØ±ÙŠ (Ø¥Ù† Ø£ÙØ¨Ø·Ù„Øª). |
| `revoke_reason_code` | `character varying(64)` | `YES` | `NULL` | Ø³Ø¨Ø¨ Ø§Ù„Ø¥Ø¨Ø·Ø§Ù„ Ø§Ù„Ù…Ø¹ÙŠØ§Ø±ÙŠ (`Logout`, `ReplacedByNewLogin`, `AdminDisabled`, `RoleChanged`, `PasswordReset`, `RefreshTokenReuse`). |

- **Ø§Ù„ÙÙ‡Ø§Ø±Ø³ ÙˆØ§Ù„Ù‚ÙŠÙˆØ¯:**
  - `ix_admin_sessions_admin_account_id_active`: ÙÙ‡Ø±Ø³ Ø¬Ø²Ø¦ÙŠ Ø¹Ù„Ù‰ `(admin_account_id)` Ø¨Ø´Ø±Ø· `is_active = TRUE` â€” Ù„ØªØ³Ø±ÙŠØ¹ Ø§Ù„ØªØ­Ù‚Ù‚ Ù…Ù† Ø§Ù„Ø¬Ù„Ø³Ø§Øª Ø§Ù„Ù†Ø´Ø·Ø© ÙˆØ¥Ø¨Ø·Ø§Ù„Ù‡Ø§ Ø§Ù„ÙÙˆØ±ÙŠ.
  - `ix_admin_sessions_expires_at_utc`: ÙÙ‡Ø±Ø³ Ø¹Ù„Ù‰ `(expires_at_utc)` â€” Ù„ØªÙ†Ø¸ÙŠÙ Ø§Ù„Ø¬Ù„Ø³Ø§Øª Ø§Ù„Ù…Ù†ØªÙ‡ÙŠØ©.
  - `chk_admin_sessions_active_revoked_sync`: `CHECK (is_active = FALSE OR revoked_at_utc IS NULL)`.

---

### 4.4 Ø¬Ø¯ÙˆÙ„ `identity.admin_refresh_tokens` *(Ø¬Ø¯ÙŠØ¯ â€” `Identity`)*
- **Ø§Ù„ØºØ±Ø¶ Ø§Ù„ÙˆØ¸ÙŠÙÙŠ:** Ø­ÙØ¸ Ø±Ù…ÙˆØ² Ø§Ù„ØªØ­Ø¯ÙŠØ« Ù„Ø¬Ù„Ø³Ø§Øª `admin_sessions` ÙˆØ¯Ø¹Ù… Ø§Ù„ØªØ¯ÙˆÙŠØ± ÙˆØ§ÙƒØªØ´Ø§Ù Ø¥Ø¹Ø§Ø¯Ø© Ø§Ù„Ø§Ø³ØªØ®Ø¯Ø§Ù… Ø¯ÙˆÙ† Ø§Ù„Ù…Ø³Ø§Ø³ Ø¨Ø¬Ø¯ÙˆÙ„ `identity.refresh_tokens`.
- **Ø§Ù„Ù…ÙØªØ§Ø­ Ø§Ù„Ø£Ø³Ø§Ø³ÙŠ:** `PK_admin_refresh_tokens` Ø¹Ù„Ù‰ `id`.
- **Ø§Ù„Ù…ÙØ§ØªÙŠØ­ Ø§Ù„Ø£Ø¬Ù†Ø¨ÙŠØ©:** `FK_admin_refresh_tokens_admin_sessions_admin_session_id` (`admin_session_id` -> `identity.admin_sessions(id)`, `ON DELETE CASCADE`).

| Ø§Ù„Ø¹Ù…ÙˆØ¯ | Ù†ÙˆØ¹ PostgreSQL / EF Core | NULL | Ø§Ù„Ù‚ÙŠÙ…Ø© Ø§Ù„Ø§ÙØªØ±Ø§Ø¶ÙŠØ© | Ø§Ù„ÙˆØµÙ |
|---|---|---|---|---|
| `id` | `uuid` | `NO` | â€” | Ø§Ù„Ù…Ø¹Ø±Ù Ø§Ù„ÙØ±ÙŠØ¯ Ù„Ø±Ù…Ø² Ø§Ù„ØªØ­Ø¯ÙŠØ«. |
| `admin_session_id` | `uuid` | `NO` | â€” | Ù…Ø¹Ø±Ù Ø§Ù„Ø¬Ù„Ø³Ø© Ø§Ù„Ø¥Ø¯Ø§Ø±ÙŠØ© Ø§Ù„Ù…Ø§Ù„ÙƒØ©. |
| `token_hash` | `bytea` | `NO` | â€” | ØªØ¬Ø²Ø¦Ø© `SHA-256` Ù„Ø±Ù…Ø² Ø§Ù„ØªØ­Ø¯ÙŠØ«. |
| `token_family_id` | `uuid` | `NO` | â€” | Ù…Ø¹Ø±Ù Ø¹Ø§Ø¦Ù„Ø© Ø§Ù„Ø±Ù…ÙˆØ² Ù„Ø§ÙƒØªØ´Ø§Ù Ø¥Ø¹Ø§Ø¯Ø© Ø§Ù„Ø§Ø³ØªØ®Ø¯Ø§Ù…. |
| `replaced_by_token_id` | `uuid` | `YES` | `NULL` | Ø§Ù„Ø±Ù…Ø² Ø§Ù„Ø¨Ø¯ÙŠÙ„ Ø¹Ù†Ø¯ Ø§Ù„ØªØ¯ÙˆÙŠØ±. |
| `rotated_at_utc` | `timestamp with time zone` | `YES` | `NULL` | ÙˆÙ‚Øª Ø§Ù„ØªØ¯ÙˆÙŠØ±. |
| `is_revoked` | `boolean` | `NO` | `false` | Ù‡Ù„ Ø£ÙØ¨Ø·Ù„ Ø§Ù„Ø±Ù…Ø². |
| `created_at_utc` | `timestamp with time zone` | `NO` | â€” | ÙˆÙ‚Øª Ø§Ù„Ø¥ØµØ¯Ø§Ø±. |
| `expires_at_utc` | `timestamp with time zone` | `NO` | â€” | ÙˆÙ‚Øª Ø§Ù„Ø§Ù†ØªÙ‡Ø§Ø¡. |
| `revoked_at_utc` | `timestamp with time zone` | `YES` | `NULL` | ÙˆÙ‚Øª Ø§Ù„Ø¥Ø¨Ø·Ø§Ù„. |

- **Ø§Ù„ÙÙ‡Ø§Ø±Ø³ ÙˆØ§Ù„Ù‚ÙŠÙˆØ¯:**
  - `ux_admin_refresh_tokens_token_hash`: `UNIQUE` Ø¹Ù„Ù‰ `(token_hash)` â€” Ø§Ù„Ø¨Ø­Ø« Ø§Ù„Ø³Ø±ÙŠØ¹ ÙˆÙ…Ù†Ø¹ ØªÙƒØ±Ø§Ø± Ø§Ù„ØªØ¬Ø²Ø¦Ø©.
  - `ix_admin_refresh_tokens_admin_session_id`: Ø¹Ù„Ù‰ `(admin_session_id)` â€” Ø¥Ø¨Ø·Ø§Ù„ Ø¬Ù…ÙŠØ¹ Ø±Ù…ÙˆØ² Ø§Ù„Ø¬Ù„Ø³Ø©.
  - `ix_admin_refresh_tokens_token_family_id`: Ø¹Ù„Ù‰ `(token_family_id)`.

---

### 4.5 Ø¬Ø¯ÙˆÙ„ `administration.admin_employees` *(Ø¬Ø¯ÙŠØ¯ â€” `Administration`)*
- **Ø§Ù„ØºØ±Ø¶ Ø§Ù„ÙˆØ¸ÙŠÙÙŠ:** Ù…ØµØ¯Ø± Ø§Ù„Ø­Ù‚ÙŠÙ‚Ø© Ù„Ø³Ø¬Ù„ Ø§Ù„Ù…ÙˆØ¸Ù Ø§Ù„Ø¥Ø¯Ø§Ø±ÙŠ ÙˆØ­Ø§Ù„Ø© ØªÙØ¹ÙŠÙ„Ù‡ Ø§Ù„ØªØ´ØºÙŠÙ„ÙŠØ©ØŒ Ø¯ÙˆÙ† Ø£ÙŠ Ù…Ù„Ù Ø´Ø®ØµÙŠ Ø£Ùˆ ÙˆØ¸ÙŠÙÙŠ ØªÙØµÙŠÙ„ÙŠ (`ADM-001-DEC-04`, `ADM-001-DEC-05`).
- **Ø§Ù„Ù…ÙØªØ§Ø­ Ø§Ù„Ø£Ø³Ø§Ø³ÙŠ:** `PK_admin_employees` Ø¹Ù„Ù‰ `id`.
- **Ø§Ù„Ù…ÙØ§ØªÙŠØ­ Ø§Ù„Ø£Ø¬Ù†Ø¨ÙŠØ©:** Ù„Ø§ ÙŠÙˆØ¬Ø¯ FK Ø¹Ø§Ø¨Ø± Ù„Ù„Ù…Ø®Ø·Ø·Ø§Øª Ø¥Ù„Ù‰ `identity.admin_accounts`Ø› `admin_account_id` Ù‡Ùˆ Ù…Ø±Ø¬Ø¹ Ù…Ù†Ø·Ù‚ÙŠ ÙØ±ÙŠØ¯.

| Ø§Ù„Ø¹Ù…ÙˆØ¯ | Ù†ÙˆØ¹ PostgreSQL / EF Core | NULL | Ø§Ù„Ù‚ÙŠÙ…Ø© Ø§Ù„Ø§ÙØªØ±Ø§Ø¶ÙŠØ© | Ø§Ù„ÙˆØµÙ |
|---|---|---|---|---|
| `id` | `uuid` | `NO` | â€” | Ø§Ù„Ù…Ø¹Ø±Ù Ø§Ù„Ø¯Ø§Ø®Ù„ÙŠ Ù„Ø³Ø¬Ù„ Ø§Ù„Ù…ÙˆØ¸Ù (`AdminEmployeeId`). |
| `admin_account_id` | `uuid` | `NO` | â€” | Ø§Ù„Ù…Ø¹Ø±Ù Ø§Ù„Ù…Ù†Ø·Ù‚ÙŠ Ø§Ù„Ù…Ø·Ø§Ø¨Ù‚ Ù„Ù€ `identity.admin_accounts.id`. |
| `is_active` | `boolean` | `NO` | `true` | Ø­Ø§Ù„Ø© ØªÙØ¹ÙŠÙ„ Ø§Ù„Ù…ÙˆØ¸Ù ÙÙŠ `Administration` (Ù…Ø³ØªÙ‚Ù„Ø© Ù…Ù„ÙƒÙŠØ§Ù‹ Ø¹Ù† `Identity`). |
| `is_bootstrap_super_admin` | `boolean` | `NO` | `false` | ÙŠÙ…ÙŠØ² Ø³Ø¬Ù„ Ø£ÙˆÙ„ `SuperAdmin` Ø§Ù„Ù…Ù‡ÙŠØ£ Ø¨Ø§Ù„Ù€ Bootstrap. |
| `created_at_utc` | `timestamp with time zone` | `NO` | â€” | ÙˆÙ‚Øª Ø¥Ù†Ø´Ø§Ø¡ Ø³Ø¬Ù„ Ø§Ù„Ù…ÙˆØ¸Ù. |
| `created_by_admin_id` | `uuid` | `YES` | `NULL` | Ù…Ø¹Ø±Ù `SuperAdmin` Ø§Ù„Ù…Ù†Ø´Ø¦ (`NULL` ÙÙŠ Bootstrap). |
| `updated_at_utc` | `timestamp with time zone` | `NO` | â€” | ÙˆÙ‚Øª Ø¢Ø®Ø± ØªØ­Ø¯ÙŠØ«. |
| `deactivated_at_utc` | `timestamp with time zone` | `YES` | `NULL` | ÙˆÙ‚Øª Ø¢Ø®Ø± ØªØ¹Ø·ÙŠÙ„ (Ø£Ùˆ `NULL` Ø¹Ù†Ø¯ Ø§Ù„ØªÙØ¹ÙŠÙ„). |
| `deactivated_by_admin_id` | `uuid` | `YES` | `NULL` | Ù…Ø¹Ø±Ù `SuperAdmin` Ø§Ù„Ø°ÙŠ Ù†ÙÙ‘Ø° Ø§Ù„ØªØ¹Ø·ÙŠÙ„. |
| `deactivation_reason` | `character varying(500)` | `YES` | `NULL` | Ø³Ø¨Ø¨ Ø§Ù„ØªØ¹Ø·ÙŠÙ„ Ø¹Ù†Ø¯ ØªØ³Ø¬ÙŠÙ„Ù‡. |

- **Ø§Ù„ÙÙ‡Ø§Ø±Ø³ ÙˆØ§Ù„Ù‚ÙŠÙˆØ¯:**
  - `ux_admin_employees_admin_account_id`: `UNIQUE` Ø¹Ù„Ù‰ `(admin_account_id)` â€” Ø¹Ù„Ø§Ù‚Ø© Ù…Ù†Ø·Ù‚ÙŠØ© `1:1` Ø¨ÙŠÙ† Ø­Ø³Ø§Ø¨ Ø§Ù„Ù‡ÙˆÙŠØ© ÙˆØ³Ø¬Ù„ Ø§Ù„Ù…ÙˆØ¸Ù.
  - `ux_admin_employees_single_bootstrap`: `UNIQUE` Ø¬Ø²Ø¦ÙŠ Ø¹Ù„Ù‰ `(is_bootstrap_super_admin)` Ø¨Ø´Ø±Ø· `is_bootstrap_super_admin = TRUE`.
  - `ix_admin_employees_is_active`: Ø¹Ù„Ù‰ `(is_active)` â€” ØªØ³Ø±ÙŠØ¹ Ø§Ø³ØªØ¹Ù„Ø§Ù…Ø§Øª Ø§Ù„Ø·Ø§Ù‚Ù… Ø§Ù„ÙØ¹Ø§Ù„.
  - `chk_admin_employees_deactivation_sync`: `CHECK ((is_active = TRUE AND deactivated_at_utc IS NULL) OR (is_active = FALSE AND deactivated_at_utc IS NOT NULL))`.

---

### 4.6 Ø¬Ø¯ÙˆÙ„ `administration.admin_employee_role_assignments` *(Ø¬Ø¯ÙŠØ¯ â€” `Administration`)*
- **Ø§Ù„ØºØ±Ø¶ Ø§Ù„ÙˆØ¸ÙŠÙÙŠ:** Ø­ÙØ¸ Ø§Ù„Ø¯ÙˆØ± Ø§Ù„Ø¥Ø¯Ø§Ø±ÙŠ Ø§Ù„ÙˆØ­ÙŠØ¯ Ù„ÙƒÙ„ Ù…ÙˆØ¸ÙØŒ ÙˆØ§Ù„ØªØ®ØµØµ Ø§Ù„ÙˆØ­ÙŠØ¯ Ø¹Ù†Ø¯ ÙƒÙˆÙ† Ø§Ù„Ø¯ÙˆØ± `VerificationReviewer`ØŒ ÙˆÙ…Ù†Ø¹ ØªØ¹Ø¯Ø¯ `SuperAdmin` Ø¹Ù„Ù‰ Ù…Ø³ØªÙˆÙ‰ Ø§Ù„Ø¨ÙŠØ§Ù†Ø§Øª (`ADM-001-DEC-03`, `ADM-001-DEC-06`, `ADM-001-DEC-12`).
- **Ø§Ù„Ù…ÙØªØ§Ø­ Ø§Ù„Ø£Ø³Ø§Ø³ÙŠ:** `PK_admin_employee_role_assignments` Ø¹Ù„Ù‰ `id`.
- **Ø§Ù„Ù…ÙØ§ØªÙŠØ­ Ø§Ù„Ø£Ø¬Ù†Ø¨ÙŠØ©:** `FK_admin_employee_role_assignments_admin_employees_admin_employee_id` (`admin_employee_id` -> `administration.admin_employees(id)`, `ON DELETE CASCADE`).

| Ø§Ù„Ø¹Ù…ÙˆØ¯ | Ù†ÙˆØ¹ PostgreSQL / EF Core | NULL | Ø§Ù„Ù‚ÙŠÙ…Ø© Ø§Ù„Ø§ÙØªØ±Ø§Ø¶ÙŠØ© | Ø§Ù„ÙˆØµÙ |
|---|---|---|---|---|
| `id` | `uuid` | `NO` | â€” | Ù…Ø¹Ø±Ù Ø¥Ø³Ù†Ø§Ø¯ Ø§Ù„Ø¯ÙˆØ±. |
| `admin_employee_id` | `uuid` | `NO` | â€” | Ù…Ø±Ø¬Ø¹ Ø³Ø¬Ù„ Ø§Ù„Ù…ÙˆØ¸Ù ÙÙŠ `administration.admin_employees`. |
| `role_name` | `character varying(50)` | `NO` | â€” | Ø£Ø­Ø¯ Ø§Ù„Ø£Ø¯ÙˆØ§Ø± Ø§Ù„Ø®Ù…Ø³Ø©: `SuperAdmin`, `Admin`, `Support`, `FinanceAdmin`, `VerificationReviewer`. |
| `reviewer_specialization` | `character varying(50)` | `YES` | `NULL` | Ø§Ù„ØªØ®ØµØµ Ø§Ù„ÙˆØ­ÙŠØ¯ Ù„Ù€ `VerificationReviewer`: `Shipper`, `CommercialShipper`, `TransportPartner`, `Driver`. |
| `assigned_at_utc` | `timestamp with time zone` | `NO` | â€” | ÙˆÙ‚Øª Ø¥Ø³Ù†Ø§Ø¯ Ø§Ù„Ø¯ÙˆØ± Ø§Ù„Ø­Ø§Ù„ÙŠ. |
| `assigned_by_admin_id` | `uuid` | `YES` | `NULL` | Ù…Ø¹Ø±Ù `SuperAdmin` Ø§Ù„Ù…Ø³Ù†ÙØ¯ (`NULL` ÙÙŠ Bootstrap). |
| `updated_at_utc` | `timestamp with time zone` | `NO` | â€” | ÙˆÙ‚Øª Ø¢Ø®Ø± ØªØ¹Ø¯ÙŠÙ„ Ø¹Ù„Ù‰ Ø§Ù„Ø¥Ø³Ù†Ø§Ø¯. |

- **Ø§Ù„ÙÙ‡Ø§Ø±Ø³ ÙˆØ§Ù„Ù‚ÙŠÙˆØ¯:**
  - `ux_admin_employee_role_assignments_employee_id`: `UNIQUE` Ø¹Ù„Ù‰ `(admin_employee_id)` â€” **ÙŠÙØ±Ø¶ Ù‚Ø§Ø¹Ø¯Ø© Ø§Ù„Ø¯ÙˆØ± Ø§Ù„ÙˆØ§Ø­Ø¯ Ù„ÙƒÙ„ Ù…ÙˆØ¸Ù Ø¹Ù„Ù‰ Ù…Ø³ØªÙˆÙ‰ Ø§Ù„Ù‚Ø§Ø¹Ø¯Ø©**.
  - `ux_admin_employee_role_assignments_single_super_admin`: `UNIQUE` Ø¬Ø²Ø¦ÙŠ Ø¹Ù„Ù‰ `(role_name)` Ø¨Ø´Ø±Ø· `role_name = 'SuperAdmin'` â€” **ÙŠÙ…Ù†Ø¹ ÙˆØ¬ÙˆØ¯ Ø£ÙƒØ«Ø± Ù…Ù† `SuperAdmin` ÙˆØ§Ø­Ø¯ Ø¹Ù„Ù‰ Ù…Ø³ØªÙˆÙ‰ Ø§Ù„Ù‚Ø§Ø¹Ø¯Ø© Ø­ØªÙ‰ Ù…Ø¹ Ø§Ù„ØªØ²Ø§Ù…Ù†**.
  - `ix_admin_employee_role_assignments_role_spec`: Ø¹Ù„Ù‰ `(role_name, reviewer_specialization)` â€” ØªØ³Ø±ÙŠØ¹ Ø§Ù„Ø¨Ø­Ø« Ø¹Ù† Ø§Ù„Ù…Ø±Ø§Ø¬Ø¹ÙŠÙ† Ø­Ø³Ø¨ Ø§Ù„ØªØ®ØµØµ.
  - `chk_admin_employee_role_assignments_role_name`: `CHECK (role_name IN ('SuperAdmin', 'Admin', 'Support', 'FinanceAdmin', 'VerificationReviewer'))`.
  - `chk_admin_employee_role_assignments_specialization`: `CHECK ((role_name = 'VerificationReviewer' AND reviewer_specialization IN ('Shipper', 'CommercialShipper', 'TransportPartner', 'Driver')) OR (role_name <> 'VerificationReviewer' AND reviewer_specialization IS NULL))`.

---

## 5. Ù…Ø®Ø·Ø· Ø§Ù„Ø¹Ù„Ø§Ù‚Ø§Øª Ø¨ÙŠÙ† `Identity` Ùˆ`Administration`

```mermaid
flowchart LR
    subgraph IdentitySchema["identity schema (ApplicationIdentityDbContext)"]
        AA["admin_accounts\n(PK id, UNIQUE normalized_email)"]
        ABS["admin_bootstrap_state\n(PK id=1, FK bootstrap_admin_account_id)"]
        AS["admin_sessions\n(PK id, FK admin_account_id)"]
        ART["admin_refresh_tokens\n(PK id, FK admin_session_id)"]
        ABS -->|RESTRICT| AA
        AS -->|CASCADE| AA
        ART -->|CASCADE| AS
    end

    subgraph AdminSchema["administration schema (AdministrationDbContext)"]
        AE["admin_employees\n(PK id, UNIQUE admin_account_id)"]
        AERA["admin_employee_role_assignments\n(PK id, UNIQUE FK admin_employee_id,\nPartial UNIQUE role='SuperAdmin')"]
        AAL["admin_audit_logs\n(performed_by_user_id)"]
        AERA -->|CASCADE| AE
    end

    AA -. "Logical UUID Contract\n(admin_account_id â€” No Cross-Schema FK)" .- AE
```

---

## 6. Ø¯ÙˆØ±Ø© Ø§Ù„Ø¯Ø®ÙˆÙ„ ÙˆØ§Ù„Ø¬Ù„Ø³Ø§Øª ÙˆØ§Ù„ØªÙƒØ§Ù…Ù„

### 6.1 Ø§Ù„Ø±Ø¨Ø· Ø§Ù„Ù…Ù†Ø·Ù‚ÙŠ ÙˆØ¹Ù‚Ø¯ Ø§Ù„ØªÙƒØ§Ù…Ù„ (`Identity` <-> `Administration`)
- ÙŠØªÙˆØ§ØµÙ„ Ø§Ù„Ù…ÙˆØ¯ÙŠÙˆÙ„Ø§Ù† Ø¹Ø¨Ø± Ø¹Ù‚Ø¯ Ø®Ø¯Ù…Ø© ÙÙŠ `BuildingBlocks` (Ù…Ø«Ù„Ø§Ù‹ `IAdminAuthorizationReader` + `IAdminAccountLifecycleCoordinator`) Ø¨Ø§Ø³ØªØ®Ø¯Ø§Ù… `AdminAccountId` (`Guid`)ØŒ Ø¯ÙˆÙ† Ù‚Ø±Ø§Ø¡Ø©/ÙƒØªØ§Ø¨Ø© Ù…Ø¨Ø§Ø´Ø±Ø© ÙÙŠ Ø¬Ø¯Ø§ÙˆÙ„ Ø§Ù„Ù…ÙˆØ¯ÙŠÙˆÙ„ Ø§Ù„Ø¢Ø®Ø± ÙˆØ¯ÙˆÙ† FK Ø¹Ø§Ø¨Ø± Ù„Ù„Ù…Ø®Ø·Ø·Ø§Øª.

### 6.2 ØªØ³Ø¬ÙŠÙ„ Ø§Ù„Ø¯Ø®ÙˆÙ„ Ø§Ù„Ø¥Ø¯Ø§Ø±ÙŠ (`POST /api/identity/auth/admin/login`) Ùˆ`Refresh`
1. ÙŠØ·Ø¨Ù‘Ø¹ `Identity` Ø§Ù„Ø¨Ø±ÙŠØ¯ Ø§Ù„Ø¥Ù„ÙƒØªØ±ÙˆÙ†ÙŠ ÙˆÙŠØ¨Ø­Ø« ÙÙŠ `identity.admin_accounts` Ø¹Ø¨Ø± `normalized_email`.
2. ÙŠØªØ­Ù‚Ù‚ `Identity` Ù…Ù† `is_enabled = true` ÙˆØ¹Ø¯Ù… Ø§Ù„Ù‚ÙÙ„ Ø§Ù„Ù…Ø¤Ù‚Øª ÙˆØµØ­Ø© `password_hash`.
3. ÙŠØ³ØªØ¯Ø¹ÙŠ `Identity` Ø¹Ù‚Ø¯ `Administration` Ù„Ù„ØªØ­Ù‚Ù‚ Ù…Ù† ÙˆØ¬ÙˆØ¯ Ø³Ø¬Ù„ ÙÙŠ `admin_employees` Ø¨Ø­Ø§Ù„Ø© `is_active = true` ÙˆØ¬Ù„Ø¨ `(role_name, reviewer_specialization)` Ù…Ù† `admin_employee_role_assignments`.
   - **Ø¹Ù†Ø¯ ÙØ´Ù„ Ø§Ù„Ø§ØªØµØ§Ù„ Ø£Ùˆ Ø¹Ø¯Ù… ØªÙˆÙØ± `Administration` Ø£Ùˆ ØºÙŠØ§Ø¨ Ø§Ù„Ø¯ÙˆØ±:** ÙŠØ±ÙØ¶ `Identity` Ø§Ù„Ø¯Ø®ÙˆÙ„/Ø§Ù„ØªØ¬Ø¯ÙŠØ¯ ÙÙˆØ±Ø§Ù‹ (**Fail-Closed / Default Deny**)ØŒ ÙˆÙ„Ø§ ÙŠÙ…Ù†Ø­ Ø£ÙŠ ÙˆØµÙˆÙ„ Ø£Ùˆ Ø¯ÙˆØ± Ø§Ø­ØªÙŠØ§Ø·ÙŠ.
4. ÙŠÙ†Ø´Ø¦ `Identity` Ø¬Ù„Ø³Ø© ÙÙŠ `identity.admin_sessions` (Ø¶Ù…Ù† `Admin Scope`) ÙˆØ±Ù…Ø² ØªØ­Ø¯ÙŠØ« ÙÙŠ `identity.admin_refresh_tokens`ØŒ ÙˆÙŠØµØ¯Ø± JWT ÙŠØ­Ù…Ù„ `sub = admin_account_id`, `sid = admin_session_id`, `security_stamp`, `access_scope = AdminScope`, `ClaimTypes.Role = role_name` (Ùˆ`reviewer_specialization` Ø¹Ù†Ø¯ Ø§Ù†Ø·Ø¨Ø§Ù‚Ù‡).

### 6.3 Ø¥ØºÙ„Ø§Ù‚ Bootstrap Ù†Ù‡Ø§Ø¦ÙŠØ§Ù‹ Ø¨Ø¹Ø¯ Ø§Ù„ØªÙ‡ÙŠØ¦Ø© Ø§Ù„Ø£ÙˆÙ„Ù‰ (`ADM-001-DEC-01`)
- Ø¯Ø§Ø®Ù„ Ù…Ø¹Ø§Ù…Ù„Ø© Ù…Ø­Ù…ÙŠØ© Ø¨Ù‚ÙÙ„ `PostgreSQL Advisory Lock` Ø¹Ù„Ù‰ Ù…ÙØªØ§Ø­ Bootstrap Ø«Ø§Ø¨Øª:
  1. ÙŠÙØ­Øµ ÙˆØ¬ÙˆØ¯ Ø§Ù„ØµÙ `id = 1` ÙÙŠ `identity.admin_bootstrap_state`Ø› Ø¥Ø°Ø§ ÙƒØ§Ù† `is_completed = TRUE` ÙŠØ±ÙØ¶ Ø§Ù„Ø·Ù„Ø¨ ÙÙˆØ±Ø§Ù‹.
  2. ÙŠÙ†Ø´Ø¦ `admin_accounts` (`is_bootstrap_super_admin = TRUE`) ÙˆÙŠÙØºÙ„Ù‚ `admin_bootstrap_state` (`is_completed = TRUE`) ÙÙŠ Ù…Ø¹Ø§Ù…Ù„Ø© `Identity`.
  3. ÙŠÙ†Ø´Ø¦ `admin_employees` + `admin_employee_role_assignments` (`role_name = 'SuperAdmin'`) ÙÙŠ `Administration` (Ù…Ø¹ Idempotency/ØªØ¹ÙˆÙŠØ¶ Ø¹Ù†Ø¯ ÙØ´Ù„ Ø§Ù„Ø®Ø·ÙˆØ©).
  4. Ø­ØªÙ‰ Ù„Ùˆ Ø¹ÙØ·Ù‘Ù„ Ø§Ù„Ø­Ø³Ø§Ø¨ Ù„Ø§Ø­Ù‚Ø§Ù‹ØŒ ÙŠØ¨Ù‚Ù‰ `admin_bootstrap_state.is_completed = TRUE` ÙÙ„Ø§ ÙŠÙØ¹Ø§Ø¯ ÙØªØ­ Bootstrap ØªÙ„Ù‚Ø§Ø¦ÙŠØ§Ù‹ Ø£Ø¨Ø¯Ø§Ù‹.

### 6.4 Ø­Ù…Ø§ÙŠØ© Ø¢Ø®Ø± `SuperAdmin` Ù…Ù† Ø§Ù„Ø¹Ù…Ù„ÙŠØ§Øª Ø§Ù„Ù…ØªØ²Ø§Ù…Ù†Ø© (`ADM-001-DEC-12`)
- Ù‚Ø¨Ù„ Ø£ÙŠ ØªØ¹Ø·ÙŠÙ„ Ù…ÙˆØ¸Ù Ø£Ùˆ ØªØºÙŠÙŠØ± Ø¯ÙˆØ±Ù‡:
  1. ØªÙÙØªØ­ Ù…Ø¹Ø§Ù…Ù„Ø© `READ COMMITTED` ÙÙŠ `Administration` Ù…Ø¹ `pg_advisory_xact_lock` Ø¹Ù„Ù‰ Ù…ÙØªØ§Ø­ Ø­ÙˆÙƒÙ…Ø© Ø§Ù„Ø£Ø¯ÙˆØ§Ø± Ø§Ù„Ø¥Ø¯Ø§Ø±ÙŠØ©ØŒ Ø£Ùˆ `SELECT ... FOR UPDATE` Ø¹Ù„Ù‰ ØµÙ `admin_employee_role_assignments` Ø§Ù„Ù…Ø³ØªÙ‡Ø¯Ù + Ø¹Ø¯Ù‘ ØµÙÙˆÙ `SuperAdmin` Ø§Ù„ÙØ¹Ø§Ù„ÙŠÙ† (`is_active = TRUE AND role_name = 'SuperAdmin'`).
  2. Ø¥Ø°Ø§ ÙƒØ§Ù† Ø§Ù„Ù…ÙˆØ¸Ù Ø§Ù„Ù…Ø³ØªÙ‡Ø¯Ù ÙŠØ­Ù…Ù„ `SuperAdmin` ÙˆÙƒØ§Ù† Ø¹Ø¯Ø¯ Ø§Ù„Ù…Ø¯Ø±Ø§Ø¡ Ø§Ù„Ø£Ø¹Ù„Ù‰ Ø§Ù„ÙØ¹Ø§Ù„ÙŠÙ† Ø§Ù„Ù…ØªØ¨Ù‚ÙŠÙ† Ø¨Ø¹Ø¯ Ø§Ù„ØªØºÙŠÙŠØ± Ø³ÙŠØµØ¨Ø­ `0`ØŒ ØªÙØ±ÙØ¶ Ø§Ù„Ø¹Ù…Ù„ÙŠØ© ÙÙˆØ±Ø§Ù‹.
  3. ÙƒÙ…Ø§ ÙŠÙ…Ù†Ø¹ Ø§Ù„ÙÙ‡Ø±Ø³ Ø§Ù„Ø¬Ø²Ø¦ÙŠ `ux_admin_employee_role_assignments_single_super_admin` Ø¥Ù†Ø´Ø§Ø¡ `SuperAdmin` Ø«Ø§Ù†Ù Ø¨Ø§Ù„ØªÙˆØ§Ø²ÙŠ Ø¹Ù„Ù‰ Ù…Ø³ØªÙˆÙ‰ PostgreSQL.

### 6.5 Ø§Ù„Ø¥Ù†Ù‡Ø§Ø¡ Ø§Ù„ÙÙˆØ±ÙŠ Ù„Ù„Ø¬Ù„Ø³Ø§Øª Ø¹Ù†Ø¯ Ø§Ù„ØªØ¹Ø·ÙŠÙ„ Ø£Ùˆ ØªØºÙŠÙŠØ± Ø§Ù„Ø¯ÙˆØ± Ø£Ùˆ ÙƒÙ„Ù…Ø© Ø§Ù„Ù…Ø±ÙˆØ± (`ADM-001-DEC-10`, `ADM-001-DEC-11`)
- Ø¹Ù†Ø¯ ØªÙ†ÙÙŠØ° `SuperAdmin` Ù„Ø£ÙŠ Ù…Ù† Ø§Ù„Ø¹Ù…Ù„ÙŠØ§Øª Ø§Ù„Ø«Ù„Ø§Ø«:
  1. ØªØ¯ÙˆÙŠØ± `security_stamp` ÙÙŠ `identity.admin_accounts` (Ø¹Ù†Ø¯ ØªØºÙŠÙŠØ± ÙƒÙ„Ù…Ø© Ø§Ù„Ù…Ø±ÙˆØ± Ø£Ùˆ Ø§Ù„ØªØ¹Ø·ÙŠÙ„ Ø£Ùˆ ØªØºÙŠÙŠØ± Ø§Ù„Ø¯ÙˆØ±).
  2. Ø¥Ø¨Ø·Ø§Ù„ Ø¬Ù…ÙŠØ¹ ØµÙÙˆÙ `identity.admin_sessions` Ø§Ù„Ù†Ø´Ø·Ø© Ù„Ù„Ø­Ø³Ø§Ø¨ (`is_active = FALSE`, `revoked_at_utc = nowUtc`, `revoke_reason_code = ...`) ÙˆØ¥Ø¨Ø·Ø§Ù„ `admin_refresh_tokens` Ø§Ù„Ù…Ø±ØªØ¨Ø·Ø© Ø¨Ù‡Ø§.
  3. ÙÙŠ `JwtBearerEvents.OnTokenValidated` Ø§Ù„Ø®Ø§Øµ Ø¨Ù€ `Admin Scope`: Ø§Ù„ØªØ­Ù‚Ù‚ Ù…Ù† Ù†Ø´Ø§Ø· Ø§Ù„Ø¬Ù„Ø³Ø© ÙÙŠ `admin_sessions` + ØªØ·Ø§Ø¨Ù‚ `security_stamp` + ÙØ¹Ø§Ù„ÙŠØ© `admin_employees.is_active` ÙˆØ­Ø§Ù„Ø© Ø§Ù„Ø¯ÙˆØ± Ø§Ù„Ø­Ø§Ù„ÙŠØ© Ø¹Ø¨Ø± Ø§Ù„Ø¹Ù‚Ø¯ â€” Ù„Ø¶Ù…Ø§Ù† Ø±ÙØ¶ Ø£ÙŠ ØªÙˆÙƒÙ† Ù‚Ø¯ÙŠÙ… ÙÙˆØ±Ø§Ù‹ Ø¯ÙˆÙ† Ø§Ù†ØªØ¸Ø§Ø± Ø§Ù†ØªÙ‡Ø§Ø¡ Ø¹Ù…Ø± Ø§Ù„Ù€ JWT.

### 6.6 Ø§Ù„ØªØ­Ù‚Ù‚ Ù…Ù† ØªØ®ØµØµ `VerificationReviewer` Ø¹Ù†Ø¯ ØªØºÙŠÙŠØ± Ø§Ù„Ø¯ÙˆØ± Ø£Ùˆ Ø§Ù„ØªØ®ØµØµ (`ADM-001-DEC-06`)
- Ù‚Ø¨Ù„ ØªØºÙŠÙŠØ± `reviewer_specialization` Ø£Ùˆ ØªØ­ÙˆÙŠÙ„ `VerificationReviewer` Ø¥Ù„Ù‰ Ø¯ÙˆØ± Ø¢Ø®Ø±: ÙŠØªØ­Ù‚Ù‚ `Administration` Ø°Ø±ÙŠØ§Ù‹ Ù…Ù† Ø¹Ø¯Ù… ÙˆØ¬ÙˆØ¯ Ø£ÙŠ ØµÙ ÙÙŠ `administration.verification_claims` Ø¨Ø­Ø§Ù„Ø© Ù†Ø´Ø·Ø© (`Active`) Ø£Ùˆ Ù‚Ø¶ÙŠØ© Ù…ÙØªÙˆØ­Ø© Ù…Ø­Ø¬ÙˆØ²Ø© Ù„Ù‡Ø°Ø§ Ø§Ù„Ù…ÙˆØ¸Ù (`claimed_by_admin_id = admin_account_id`).

---

## 7. Ø®Ø·Ø© Migrations ÙˆØªØ±ØªÙŠØ¨Ù‡Ø§

Ù„Ø§ ØªÙÙ†Ø´Ø£ Ø£Ùˆ ØªÙØ·Ø¨ÙŽÙ‘Ù‚ Ø£ÙŠ Migration Ø§Ù„Ø¢Ù†Ø› ÙˆØ¹Ù†Ø¯ Ø§Ø¹ØªÙ…Ø§Ø¯ Ø§Ù„Ø®Ø·Ø© Ù„Ù„ØªÙ†ÙÙŠØ° ØªÙÙ†ÙÙŽÙ‘Ø° **ØªØ±Ø­ÙŠÙ„ØªØ§Ù† Ù…Ø³ØªÙ‚Ù„ØªØ§Ù†** Ù„ÙƒÙ„ `DbContext` Ù…Ø§Ù„Ùƒ:

1. **Migration 1 â€” `ApplicationIdentityDbContext` (`identity`):**
   - **Ø§Ù„Ø§Ø³Ù… Ø§Ù„Ù…Ù‚ØªØ±Ø­:** `Feat_Adm001_AdminAccountsAndSessions`
   - **Ø§Ù„Ù…Ø­ØªÙˆÙ‰:** Ø¥Ù†Ø´Ø§Ø¡ Ø§Ù„Ø¬Ø¯Ø§ÙˆÙ„ Ø§Ù„Ø£Ø±Ø¨Ø¹Ø©: `admin_accounts`, `admin_bootstrap_state`, `admin_sessions`, `admin_refresh_tokens` Ù…Ø¹ Ù‚ÙŠÙˆØ¯Ù‡Ø§ ÙˆÙÙ‡Ø§Ø±Ø³Ù‡Ø§ ÙˆÙ…ÙØ§ØªÙŠØ­Ù‡Ø§ Ø§Ù„Ø£Ø¬Ù†Ø¨ÙŠØ© Ø§Ù„Ø¯Ø§Ø®Ù„ÙŠØ© ÙÙ‚Ø·.
2. **Migration 2 â€” `AdministrationDbContext` (`administration`):**
   - **Ø§Ù„Ø§Ø³Ù… Ø§Ù„Ù…Ù‚ØªØ±Ø­:** `Feat_Adm001_AdminEmployeesAndRoleAssignments`
   - **Ø§Ù„Ù…Ø­ØªÙˆÙ‰:** Ø¥Ù†Ø´Ø§Ø¡ Ø§Ù„Ø¬Ø¯ÙˆÙ„ÙŠÙ†: `admin_employees` Ùˆ`admin_employee_role_assignments` Ù…Ø¹ Ù‚ÙŠÙˆØ¯ `UNIQUE`/`CHECK` ÙˆFK Ø§Ù„Ø¯Ø§Ø®Ù„ÙŠ ÙÙ‚Ø·.

- **Ø§Ù„ØªØ±ØªÙŠØ¨ Ø§Ù„Ù…Ù‚ØªØ±Ø­:** ØªÙØ·Ø¨ÙŽÙ‘Ù‚ Migration `Identity` Ø£ÙˆÙ„Ø§Ù‹ Ø«Ù… Migration `Administration` (ÙƒÙ„Ø§Ù‡Ù…Ø§ Ù…Ø³ØªÙ‚Ù„Ø§Ù† ØªÙ…Ø§Ù…Ø§Ù‹ Ø¹Ù† Ø¬Ø¯Ø§ÙˆÙ„ Ø§Ù„Ù…Ø³ØªØ®Ø¯Ù…ÙŠÙ† Ø§Ù„Ø¹Ø§Ø¯ÙŠÙŠÙ† `AspNetUsers`, `user_sessions`, `refresh_tokens`, `user_profiles`).
- **Ø§Ù„Ø£Ø«Ø± Ø¹Ù„Ù‰ Ø§Ù„Ø¨ÙŠØ§Ù†Ø§Øª Ø§Ù„Ø­Ø§Ù„ÙŠØ©:** **ØµÙØ± Ø£Ø«Ø± ÙƒØ§Ø³Ø±** â€” Ø§Ù„Ø¬Ø¯Ø§ÙˆÙ„ ÙƒÙ„Ù‡Ø§ Ø¬Ø¯ÙŠØ¯Ø© ØªÙ…Ø§Ù…Ø§Ù‹ØŒ ÙˆÙ„Ø§ ØªÙØ¹Ø¯ÙŽÙ‘Ù„ Ø£Ùˆ ØªÙØ­Ø°Ù `user_sessions` Ø£Ùˆ `refresh_tokens` Ø£Ùˆ `AspNetUsers` Ø£Ùˆ Ø£ÙŠ Ø¬Ø¯ÙˆÙ„ Ù‚Ø§Ø¦Ù….
- **Ù…Ù„Ø§Ø­Ø¸Ø© Ø§Ù„ØªØ¹Ø§ÙŠØ´ Ø§Ù„Ø§Ù†ØªÙ‚Ø§Ù„ÙŠ:** ØªØ¨Ù‚Ù‰ `IdentityAuthorization:RoleAssignments` ÙÙŠ Ø§Ù„Ø¥Ø¹Ø¯Ø§Ø¯Ø§Øª Ù…Ù‡Ù…Ù„Ø© Ø¨Ù…Ø¬Ø±Ø¯ ØªÙØ¹ÙŠÙ„ Ù…Ø³Ø§Ø± `admin_accounts` + `admin_employees`ØŒ Ù…Ø¹ Ø¥Ø²Ø§Ù„ØªÙ‡Ø§/Ø¥ÙŠÙ‚Ø§ÙÙ‡Ø§ Ø¶Ù…Ù† Ø®Ø·Ø© Ø§Ù„ØªÙ†ÙÙŠØ° Ø§Ù„Ø¨Ø±Ù…Ø¬ÙŠØ© Ø§Ù„Ù„Ø§Ø­Ù‚Ø© Ù„Ù€ `FEAT-ADM-001` (Ù…Ø¹ Ù…Ø±Ø§Ø¬Ø¹Ø© `DevelopmentIdentityDataSeeder` Ø­ØªÙ‰ Ù„Ø§ ÙŠÙ†Ø´Ø¦ Ø­Ø³Ø§Ø¨Ø§Øª `SuperAdmin` ÙÙŠ `AspNetUsers` Ù…Ø³ØªÙ‚Ø¨Ù„Ø§Ù‹).

---

## 8. Ù…Ù‚Ø§Ø±Ù†Ø© Ø§Ù„ØªØµÙ…ÙŠÙ… Ø¨Ø§Ù„Ù‚Ø±Ø§Ø±Ø§Øª Ø§Ù„Ù…Ø¹ØªÙ…Ø¯Ø©

| Ø§Ù„Ù‚Ø±Ø§Ø± Ø§Ù„Ù…Ø¹ØªÙ…Ø¯ | ÙƒÙŠÙ ÙŠØ­Ù‚Ù‚Ù‡ Ø§Ù„ØªØµÙ…ÙŠÙ… |
|---|---|
| `ADM-001-DEC-01` (Bootstrap Ù„Ù…Ø±Ø© ÙˆØ§Ø­Ø¯Ø©) | Ø¬Ø¯ÙˆÙ„ `identity.admin_bootstrap_state` Ø£Ø­Ø§Ø¯ÙŠ Ø§Ù„ØµÙ + ÙÙ‡Ø±Ø³ `ux_admin_accounts_single_bootstrap_super_admin`. |
| `ADM-001-DEC-02` (DB `Administration` Ù…ØµØ¯Ø± Ø§Ù„Ø­Ù‚ÙŠÙ‚Ø© Ù„Ù„Ø£Ø¯ÙˆØ§Ø±) | `administration.admin_employees` Ùˆ`admin_employee_role_assignments` ØªØ­Ù„Ø§Ù† Ù…Ø­Ù„ `appsettings`. |
| `ADM-001-DEC-03` Ùˆ`DEC-09` (Ø¯ÙˆØ± ÙˆØ§Ø­Ø¯Ø› Ù„Ø§ ØµÙ„Ø§Ø­ÙŠØ§Øª ÙØ±Ø¯ÙŠØ©) | ÙÙ‡Ø±Ø³ `ux_admin_employee_role_assignments_employee_id` `UNIQUE`ØŒ ÙˆÙ„Ø§ Ø¬Ø¯ÙˆÙ„ ØµÙ„Ø§Ø­ÙŠØ§Øª ÙØ±Ø¯ÙŠØ©. |
| `ADM-001-DEC-04` Ùˆ`DEC-08` (Ø§Ù„Ø¨Ø±ÙŠØ¯ ÙˆÙƒÙ„Ù…Ø© Ø§Ù„Ù…Ø±ÙˆØ± ÙÙ‚Ø·Ø› Ù„Ø§ Ù…Ù„Ù Ø´Ø®ØµÙŠ) | ØªØ®Ø²ÙŠÙ† `email`/`password_hash` ÙÙ‚Ø· ÙÙŠ `admin_accounts` Ø¯ÙˆÙ† Ø£ÙŠ Ø­Ù‚ÙˆÙ„ Ø§Ø³Ù… Ø£Ùˆ Ù‡Ø§ØªÙ Ø£Ùˆ Ù‡ÙˆÙŠØ©. |
| `ADM-001-DEC-05` Ùˆ`DEC-10` Ùˆ`DEC-11` (Ø§Ù„ØªØ¹Ø·ÙŠÙ„/ØªØºÙŠÙŠØ± Ø§Ù„Ø¯ÙˆØ±/ÙƒÙ„Ù…Ø© Ø§Ù„Ù…Ø±ÙˆØ±) | ØªØ¯ÙˆÙŠØ± `security_stamp` + Ø¥Ø¨Ø·Ø§Ù„ ÙÙˆØ±ÙŠ Ù„Ù€ `admin_sessions` Ùˆ`admin_refresh_tokens`. |
| `ADM-001-DEC-06` (ØªØ®ØµØµØ§Øª `VerificationReviewer` Ø§Ù„Ø£Ø±Ø¨Ø¹Ø©) | Ù‚ÙŠØ¯ `CHECK` ÙŠØ­ØµØ± Ø§Ù„ØªØ®ØµØµ ÙÙŠ Ø§Ù„Ù‚ÙŠÙ… Ø§Ù„Ø£Ø±Ø¨Ø¹ ÙˆÙŠÙ„Ø²Ù…Ù‡ Ù„Ù€ `VerificationReviewer` ÙÙ‚Ø·. |
| `ADM-001-DEC-07` (Ø§Ø³ØªÙ‚Ù„Ø§Ù„ Ø§Ù„Ù…Ù†Ø¸ÙˆÙ…Ø© ÙˆØ§Ù„Ø¨Ø±ÙŠØ¯) | Ø¹Ø²Ù„ ØªØ§Ù… ÙÙŠ `admin_accounts` Ùˆ`admin_sessions` Ùˆ`admin_refresh_tokens` Ø¯ÙˆÙ† Ø§Ù„Ù…Ø³Ø§Ø³ Ø¨Ù€ `AspNetUsers`/`user_sessions`. |
| `ADM-001-DEC-12` (Ø­Ù…Ø§ÙŠØ© Ø¢Ø®Ø± `SuperAdmin`) | ÙÙ‡Ø±Ø³ Ø¬Ø²Ø¦ÙŠ ÙŠÙ…Ù†Ø¹ Ø«Ø§Ù†ÙŠ `SuperAdmin` + Ù‚ÙÙ„ Ø°Ø±ÙŠ ÙŠÙ…Ù†Ø¹ Ø§Ù„ØªØ¹Ø·ÙŠÙ„ Ø£Ùˆ ØªØºÙŠÙŠØ± Ø§Ù„Ø¯ÙˆØ± Ø¥Ø°Ø§ Ù„Ù… ÙŠØ¨Ù‚ÙŽ `SuperAdmin` ÙØ¹Ø§Ù„. |
| `AD-048` (`Default Deny`) | Ø±ÙØ¶ Ø§Ù„Ù…ØµØ§Ø¯Ù‚Ø©/Ø§Ù„ØªÙÙˆÙŠØ¶ Ø¹Ù†Ø¯ Ø£ÙŠ Ù†Ù‚Øµ Ø£Ùˆ ÙØ´Ù„ ØªÙƒØ§Ù…Ù„ Ø¨ÙŠÙ† `Identity` Ùˆ`Administration`. |

---

## 9. Ø§Ù„ØªØ¹Ø§Ø±Ø¶Ø§Øª Ø£Ùˆ Ø§Ù„Ù†Ù‚Ø§Ø· Ø§Ù„ØªÙŠ ØªØ­ØªØ§Ø¬ Ù‚Ø±Ø§Ø± Ù…Ø§Ù„Ùƒ Ø§Ù„Ù…Ù†ØªØ¬

1. **Ø±Ø¨Ø· Ø¬Ù„Ø³Ø§Øª `AdminWeb` Ø¨Ù‚Ø§Ø¹Ø¯Ø© Ø§Ù„Ø¬Ù„Ø³Ø§Øª Ø§Ù„Ø­Ø§Ù„ÙŠØ© (`IsAdministrativeSession`):**
   Ø¨Ø¹Ø¯ ÙØµÙ„ `admin_sessions` Ùˆ`admin_accounts`ØŒ Ø³ÙŠØµØ¨Ø­ Ø­Ù‚Ù„ `user_sessions.is_administrative_session` ÙˆØ³Ø¬Ù„Ø§Øª Ø§Ù„Ø¥Ø¯Ø§Ø±Ø© ÙÙŠ `AspNetUsers` (Ù…Ø«Ù„ `DevelopmentIdentityDataSeeder`) Ø¥Ø±Ø«Ø§Ù‹ ØºÙŠØ± Ù…Ø³ØªØ®Ø¯Ù… Ù„Ù…Ø³Ø§Ø± Ø§Ù„Ø¥Ø¯Ø§Ø±Ø© Ø§Ù„Ø¬Ø¯ÙŠØ¯. ÙŠÙ„Ø²Ù… ØªØ£ÙƒÙŠØ¯ Ø¥ÙŠÙ‚Ø§Ù Ù…Ø³Ø§Ø± `AspNetUsers` Ø§Ù„Ø¥Ø¯Ø§Ø±ÙŠ Ø§Ù„Ù‚Ø¯ÙŠÙ… Ø¨Ø§Ù„ÙƒØ§Ù…Ù„ Ø¶Ù…Ù† ØªÙ†ÙÙŠØ° `FEAT-ADM-001` Ø¯ÙˆÙ† Ø§Ù„Ø¥Ø¨Ù‚Ø§Ø¡ Ø¹Ù„Ù‰ Ù…Ø³Ø§Ø±ÙŠÙ† Ù…ØªÙˆØ§Ø²ÙŠÙŠÙ†.
2. **Ø³ÙŠØ§Ø³Ø© Ø§Ù„Ø¬Ù„Ø³Ø© Ø§Ù„Ù†Ø´Ø·Ø© Ø§Ù„ÙˆØ§Ø­Ø¯Ø© ÙÙŠ `AdminWeb`:**
   Ù‡Ù„ ÙŠÙØ³Ù…Ø­ Ù„Ù„Ù…ÙˆØ¸Ù Ø§Ù„Ø¥Ø¯Ø§Ø±ÙŠ Ø¨Ø¬Ù„Ø³Ø© Ù†Ø´Ø·Ø© ÙˆØ§Ø­Ø¯Ø© ÙÙ‚Ø· ÙÙŠ `admin_sessions` (Ø¥Ø¨Ø·Ø§Ù„ Ø§Ù„Ø¬Ù„Ø³Ø© Ø§Ù„Ø³Ø§Ø¨Ù‚Ø© Ø¹Ù†Ø¯ Ø¯Ø®ÙˆÙ„ Ø¬Ø¯ÙŠØ¯ ÙƒÙ…Ø§ ØªÙØ¹Ù„ `AuthService.cs:76` Ø­Ø§Ù„ÙŠØ§Ù‹) Ø£Ù… Ø¨ØªØ¹Ø¯Ø¯ Ø§Ù„Ø¬Ù„Ø³Ø§ØªØŸ (Ø§Ù„ØªØµÙ…ÙŠÙ… Ø§Ù„Ù…Ù‚ØªØ±Ø­ ÙŠØªÙŠØ­ Ø§Ù„Ø­Ø§Ù„ØªÙŠÙ†ØŒ ÙˆØ¥Ø¶Ø§ÙØ© Ù‚ÙŠØ¯ Ø¬Ù„Ø³Ø© ÙˆØ§Ø­Ø¯Ø© ÙŠØªØ·Ù„Ø¨ ÙÙ‡Ø±Ø³Ø§Ù‹ ÙØ±ÙŠØ¯Ø§Ù‹ Ø¬Ø²Ø¦ÙŠØ§Ù‹ Ø¹Ù„Ù‰ `admin_account_id` Ø¥Ø°Ø§ Ø§Ø¹ØªÙ…Ø¯Ù‡Ø§ Ø§Ù„Ù…Ø§Ù„Ùƒ).

---

## 10. Ù‚Ø§Ø¦Ù…Ø© Ø¨Ù…Ø§ Ù„Ù… ÙŠØªÙ… Ø­Ø³Ù…Ù‡ (ØªÙØªØ±Ùƒ Ù„Ù…Ø§Ù„Ùƒ Ø§Ù„Ù…Ù†ØªØ¬)

1. **Ù…ØµÙÙˆÙØ© Ø§Ù„ØµÙ„Ø§Ø­ÙŠØ§Øª Ø§Ù„ØªÙØµÙŠÙ„ÙŠØ© (`BE-REVIEW-18` / `MASTER-REVIEW-01`):** Ù„Ù… ØªÙØ­Ø³Ù… Ø¨Ø¹Ø¯ ÙÙŠ Ø§Ù„Ù…Ø±Ø§Ø¬Ø¹ Ø§Ù„Ù…Ø±ÙƒØ²ÙŠØ©Ø› ÙˆØ¨Ù†Ø§Ø¡Ù‹ Ø¹Ù„ÙŠÙ‡ Ù„Ù… ÙŠÙÙ‚ØªØ±Ø­ Ø¬Ø¯ÙˆÙ„ `admin_role_permissions` ÙÙŠ Ù‡Ø°Ù‡ Ø§Ù„Ø®Ø·Ø© ÙˆØªØ¨Ù‚Ù‰ Ø§Ù„ØµÙ„Ø§Ø­ÙŠØ§Øª Ù…Ø¨Ù†ÙŠØ© Ø¹Ù„Ù‰ Ø§Ù„Ø£Ø¯ÙˆØ§Ø± Ø§Ù„Ø®Ù…Ø³Ø© Ùˆ`AD-048 Default Deny`.
2. **Ø¢Ù„ÙŠØ© Ø§Ù„Ù…ØµØ§Ø¯Ù‚Ø© Ù…ØªØ¹Ø¯Ø¯Ø© Ø§Ù„Ø¹ÙˆØ§Ù…Ù„ (`MFA`) Ù„Ù€ `AdminWeb`:** Ù…Ø¤Ø¬Ù„Ø© ÙˆÙÙ‚ `CAND-002` (`WORKING-ANALYSIS-G0-G2.md` Â§3.6.14) Ù„Ù…Ø§ Ù‚Ø¨Ù„ Ø§Ù„Ù†Ø´Ø±.
3. **Ø³ÙŠØ§Ø³Ø© Ø§Ù„Ø§Ø­ØªÙØ§Ø¸ ÙˆØ§Ù„Ø£Ø±Ø´ÙØ© Ù„Ø³Ø¬Ù„Ø§Øª `admin_sessions` Ùˆ`admin_refresh_tokens` Ø§Ù„Ù…Ù†ØªÙ‡ÙŠØ©/Ø§Ù„Ù…Ø¨Ø·Ù„Ø©:** Ù„Ù… ØªÙØ¹ØªÙ…Ø¯ Ù…Ø¯Ø¯ Ø±Ù‚Ù…ÙŠØ© Ù„Ù„Ø§Ø­ØªÙØ§Ø¸ Ø¨Ø¹Ø¯.
4. **Ù…Ø³Ø§Ø± Ø§Ù„Ø§Ø³ØªØ±Ø¯Ø§Ø¯ Ø§Ù„ØªÙ‚Ù†ÙŠ Ø§Ù„Ø·Ø§Ø±Ø¦ Ù„Ù€ `SuperAdmin` Ø¹Ù†Ø¯ ÙÙ‚Ø¯Ø§Ù† Ø§Ù„ÙˆØµÙˆÙ„ Ø§Ù„ÙˆØ­ÙŠØ¯ (`Identity Administrative Recovery`):** Ù…ÙØ´Ø§Ø± Ø¥Ù„ÙŠÙ‡ ÙÙŠ `ADM-001-DEC-12` Ø¨Ù†Ø¯ `3` Ùˆ`7` Ø¨Ø§Ø¹ØªØ¨Ø§Ø±Ù‡ Ø¥Ø¬Ø±Ø§Ø¡Ù‹ Ø§Ø³ØªØ«Ù†Ø§Ø¦ÙŠØ§Ù‹ Ø®Ø§Ø±Ø¬ Ù‡Ø°Ù‡ Ø§Ù„Ù…ÙŠØ²Ø©.
