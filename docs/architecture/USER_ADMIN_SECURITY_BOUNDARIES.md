# User/Admin Security Boundaries

- Frontend guards are UX only; backend remains final authority.
- No role model exists in backend User entity; admin endpoints currently rely on JWT authentication only.
- Recommended backend work: add role/permission model and guards for admin endpoints.
- Do not rely on localStorage role values.
EOF