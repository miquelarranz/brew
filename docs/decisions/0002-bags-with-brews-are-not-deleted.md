# 0002: Bags with brews are not deleted

Status: accepted (2026-12-16)

A bag that has brews cannot be deleted. The store returns `has_brews` and the foreign key from `brew.bag_id` is `on delete restrict`, so the database refuses it too. To retire a bag, set its status to `finished`; it stays in the history and the brews keep their context.

Considered: cascading the delete to brews (loses tasting history by accident), and soft-delete with an `archived` flag (a second state next to `open` and `finished` that means the same thing for a single user).

Consequence: deleting only works for bags with no brews (for example one created by mistake). The UI offers "mark finished" for the rest.
