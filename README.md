<picture>
  <source media="(prefers-color-scheme: dark)" srcset="readme-banner-dark.png" />
  <img src="readme-banner.png" alt="OpenWorkOrders: a photographed purchase order with a quantity corrected by hand, beside the order form read from it and a note to check that quantity" width="100%" />
</picture>

# OpenWorkOrders

Open-source work order board for manufacturers and workshops. Drop in the order sheet you already have and the shop floor works from a tablet: red to do, orange in progress, green done.

[![Deploy with Clawnify](https://app.clawnify.com/deploy-button.svg)](https://app.clawnify.com/deploy?repo=clawnify/OpenWorkOrders)

## See it in action

Conceptual UI illustrations of the app's main capabilities, with fictional example data. Open an image to see the details.

| A photo of the order is enough | The board everyone can read |
| --- | --- |
| [![Order sheet with a quantity corrected by hand, and the form read from it asking to check that quantity](previews/sheet-to-order.png)](previews/sheet-to-order.png) | [![Tablet with orders to do in red, in progress in orange and done today in green](previews/shop-floor-board.png)](previews/shop-floor-board.png) |
| **Counted where it is made** | **Done, with a note for the office** |
| [![Number pad with 950 of 1,200 pieces typed for one item, in front of the order's items](previews/count-pieces.png)](previews/count-pieces.png) | [![Finish this order question with a note for the office, in front of the order's history](previews/finish-note.png)](previews/finish-note.png) |

## What it does

- **Reads the order sheet for you.** Drop in a PDF, a scan or a phone photo: the customer's purchase order, or the confirmation your own software printed. AI fills in the customer, order numbers, dates and every item, and leaves prices out. It lists what it was unsure of, such as a quantity corrected by hand.
- **You check it beside the sheet.** Nothing reaches the board until someone has compared the form with the sheet and added it. An order number already on the board is recognised, so the same sheet doesn't become two orders.
- **A board for the shop floor.** To do, in progress and done today, nearest due date first, with late orders marked. Each card shows the item codes and quantities still to make.
- **A tablet with no accounts.** Open one link on each tablet, or scan its code. People tap an order to see its items beside the sheet, count what is made, and leave a note when they finish. Finishing an order asks first, so one wrong tap changes nothing. If a tablet is lost, make a new link and the old one stops working.
- **Progress the office can see.** The order moves by itself: some made is in progress, all made is done. Its history shows each count and who changed what.
- **Notes about your sheets.** Write down what is particular about them ("codes starting with NV are the customer's, not ours") and the reader follows it on every sheet.
- **English and Italian**, in the office and on the tablets.

It works from the sheet your current software prints, so there is nothing to connect. It doesn't write back to that software.

## The agent's part

On Clawnify the app comes with instructions for the workspace's agent ([agent.md](agent.md)). The agent:

- sets up the company, language and notes about your sheets from your answers when you deploy,
- adds orders you send it, and tells you what to check,
- answers "what is late?" and "where is Torrefiore's order?".

## Develop

```bash
pnpm install
cp .dev.vars.example .dev.vars   # optional: an OpenRouter key, to read sheets
pnpm dev     # creates the local database and starts the app
pnpm seed    # optional: made-up orders for a made-up company
```

Open `http://localhost:5173`. The API is at `/api`, described at `/api/openapi.json` and `/llms.txt`. Without a key, orders are typed in.

```bash
pnpm typecheck
pnpm test
pnpm build
```

## Architecture

- **Frontend:** React 19, TypeScript, Tailwind CSS v4. The tablet page loads its own small bundle.
- **Backend:** Hono OpenAPI server with Zod validation
- **Storage:** SQLite for orders, object storage for the sheets
- **Reading:** a vision model through OpenRouter, asked for a fixed set of fields. Requests go only to providers that don't keep or train on them. The models are one line in [`src/server/reader.ts`](src/server/reader.ts).

## Not in this version

Import and export with an ERP, a page where customers follow their order, machine planning, and adding several sheets at once.

<!-- clawnify:access:start -->
## Sign-in and access

On [Clawnify](https://clawnify.com), sign-in, access and roles are run by the platform, not written into this app: they are the code where one mistake exposes your data.

- **One sign-in for every app.** Your team signs in to Clawnify once. This app has no login page, password reset or user table of its own.
- **Private by default.** Only your workspace's members and agents can open it. Every other request is refused before it reaches the app's code. Owners can require two-factor sign-in.
- **People and roles.** Each request carries the verified person (`user(c)` from `@clawnify/app`), and `members(env)` (0.4.20 and later) lists the workspace with names, photos and roles. `hasRole(c, "admin")` keeps an action to admins on Team plans and above.
- **Public only where declared.** As shipped, `clawnify.json` opens these paths to anyone under `api.public_routes`: `/floor/*` (GET, HEAD), `/api/floor/**` (GET, PATCH), `/assets/**` (GET, HEAD), `/pdfjs/**` (GET, HEAD) and 1 more. Everything else stays private.

Running this app outside Clawnify? There is no sign-in in the code, so put your own in front of it. [How access works](https://docs.clawnify.com/concepts/apps/#who-can-open-your-app)
<!-- clawnify:access:end -->

## License

MIT
