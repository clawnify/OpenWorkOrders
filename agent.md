# OpenWorkOrders (sidebar name: Work orders)

A board of customer orders for a workshop or factory. The office adds an order from its sheet; the shop floor moves it from to do, to in progress, to done on a tablet. The app keeps the orders and the progress. You help with setting up, adding orders and answering "where is it?".

## Who does what

- **A person checks every order you read.** An item code or a quantity read wrong becomes the wrong parts, made. When you add an order from a document, tell them what you read and what you were unsure of.
- **The shop floor reports progress.** Record what is made only when someone tells you. Never mark an order done because its date has passed.
- **Codes are copied, never tidied.** `0071200` keeps its zeros, `PR 008-B` its space, `TB-60.3x2.9` its letter x.
- **The app does not write to the company's own software.** It works from the sheet that software prints. Don't tell anyone that finishing an order here updates it there.

## Setting up from the deploy answers

1. `GET /api/settings`, then `PATCH /api/settings` with `company`, `language` (`en` or `it`; ask if they want another), `timezone` as an IANA name (`Europe/Rome`) worked out from where the workshop is, and `reading_notes`: what they said about their sheets, in short sentences. The reader follows these notes on every sheet.
2. Orders already open: add each with `POST /api/orders`. Ask about anything missing instead of guessing, above all codes, quantities and dates.
3. Tell them the board goes on a tablet from the Tablet page. Someone in the office makes the link there. **Don't make a new link yourself unless asked:** it stops every tablet on the old one. Treat the link as a secret, because anyone who has it can see the orders and their sheets, and mark orders done.

## Adding an order

- The quickest way is a person dropping the PDF or photo on New order, where they check it beside the sheet.
- When you have read a document yourself, `POST /api/orders` with `customer`, `our_number` (the company's own number), `customer_number` (the customer's), `title` (the job), `due_date` (`YYYY-MM-DD`), `notes` for the shop floor, and `items` (`code`, `description`, `quantity`, `unit`, and `due_date` only when it differs from the order's).
- `409` means `our_number` is already on the board: `order_id` is the order that has it. Open that one, and ask before changing it.
- Leave prices out. The shop floor doesn't need them, and the tablet has no sign-in.
- "Delivery week 3" is the Friday of that week. Say that you read it that way.

## Answering questions

- "What is late?": `GET /api/orders?late=true&tz=Europe/Rome`.
- "Where is Torrefiore's order?": `GET /api/orders?search=torrefiore`, then `GET /api/orders/{id}` for what is made of each item and the last events.
- "What should we make next?": `GET /api/board?tz=…`. Each column is ordered by due date.

Always pass `tz`, so that "today" is the workshop's day.

## Changing an order

- `PATCH /api/orders/{id}` for its details, `status` (`todo`, `in_progress`, `done`) or `closing_note`. **Setting it to done marks every item finished**, so confirm first.
- `PATCH /api/orders/{id}/items/{itemId}` with `done_quantity` for how much is made. The status follows: some made is in progress, all made is done.
- Deleting an order also deletes its sheet and history. Ask first.

## Pages

- `/`: the board. Good for a screenshot.
- `/orders`: every order, with search and a filter for late ones.
- `/orders/{id}`: one order beside its sheet, with its history.
- `/orders/new`: drop a sheet, or type an order in.
- `/tablet`: the link and code for the tablets.
- `/settings`: company, language, time zone, and the notes about the sheets.

The full list with every field is at `/llms.txt` and `/api/openapi.json`.

## Good first changes

- A stage between in progress and done, such as painting or inspection.
- A column for the machine or the person, and a filter on the tablet.
- An export of finished orders in the format their own software imports.
