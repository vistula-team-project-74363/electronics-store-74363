# Odeinde Electronics Store – Cross-Application REST API Integration

Practical Assignment – Cross-Application REST API Integration, Team Project – IT, Vistula University.

| | Student | Student ID |
|---|---|---|
| **This application** | Olukorede Odeinde | **74363** |
| **Partner application** | Victoria Macpepple | **73927** |

## Links

| | Link |
|---|---|
| My deployed application | https://electronics-store-74363.onrender.com |
| My REST API | https://electronics-store-74363.onrender.com/api/products |
| Partner's deployed application | https://book-store-73927.onrender.com |
| Partner's REST API (used by my backend) | https://book-store-73927.onrender.com/api/books |
| Partner's GitHub repository | https://github.com/Victoria73927/Book-store-73927 |

## Description

Odeinde Electronics Store is a small online electronics store. It has:

- a **web interface** with two clearly separated sections:
  - **Our products** (blue, "Local database"): products stored in this application's own PostgreSQL database, with full CRUD: add, edit and delete from the page.
  - **External supplier products** (orange, "Partner REST API"): products from Victoria Macpepple's application, fetched **by this application's backend** through her REST API.
- a **public REST API** (`/api/products`) that exposes the store's own products as JSON. The partner application calls this API to show our products as its external supplier products, so the integration works in both directions.
- **outage handling**: if the partner API is slow or down, the backend stops waiting after a timeout and the page shows a warning. If products were received recently, those are shown and marked as the last known data. Our own products keep working normally.

The applications never access each other's database. All communication goes through the REST APIs.

**Technology:** Node.js 18+, Express 5, PostgreSQL (Supabase, accessed through its REST API), plain HTML/CSS/JavaScript frontend. Hosted on Render (free web service).

## Architecture

```mermaid
flowchart LR
    U1([User's browser]) -->|HTTPS| A
    U2([User's browser]) -->|HTTPS| B

    subgraph SA["Application A – Odeinde Electronics Store (74363)"]
        A["Web UI + Node.js/Express backend<br/>REST API: /api/products"]
        DBA[("PostgreSQL<br/>(Supabase)<br/>table: products")]
        A <-->|SQL via Supabase REST| DBA
    end

    subgraph SB["Application B – Victoria's Book Store (73927)"]
        B["Web UI + Node.js/Express backend<br/>REST API: /api/books"]
        DBB[("PostgreSQL<br/>(Supabase, separate project)<br/>table: books")]
        B <-->|SQL via Supabase REST| DBB
    end

    A -->|"GET /api/books (JSON)<br/>external supplier products"| B
    B -->|"GET /api/products (JSON)<br/>external supplier products"| A
```

Each backend calls the other one's REST API server-side. Neither application connects to the other's database.

## Shared API contract

Both applications agreed on this JSON format. Required fields are `id`, `name` (or `title` for books) and `price`. Other fields (`category`, `quantity`, `description`, `author`) are optional and ignored if missing.

```json
{
  "id": 1,
  "name": "Wireless Mouse",
  "price": 79.99,
  "description": "Silent 2.4 GHz mouse with USB receiver",
  "category": "Accessories",
  "quantity": 25
}
```

The list endpoint returns a JSON array of these objects with `Content-Type: application/json`.

## REST API documentation

Base URL: https://electronics-store-74363.onrender.com

| Method | Path | Description | Success |
|---|---|---|---|
| GET | `/api/products` | List all our products | 200 |
| GET | `/api/products/{id}` | Get one product | 200 / 404 |
| POST | `/api/products` | Create a product | 201 / 400 |
| PUT | `/api/products/{id}` | Update a product (send only the fields to change) | 200 / 400 / 404 |
| DELETE | `/api/products/{id}` | Delete a product | 204 / 404 |
| GET | `/api/external-products` | Partner's products, fetched by this backend | 200 |
| GET | `/api/health` | Health check | 200 |

### GET /api/products

```bash
curl https://electronics-store-74363.onrender.com/api/products
```

```json
[
  { "id": 1, "name": "Wireless Mouse", "description": "Silent 2.4 GHz mouse with USB receiver", "price": 79.99, "category": "Accessories", "quantity": 25, "created_at": "2026-12-24T10:00:00.000Z" },
  { "id": 2, "name": "USB-C Hub 7-in-1", "description": "HDMI 4K, 3x USB-A, SD card, 100 W charging", "price": 149, "category": "Accessories", "quantity": 12, "created_at": "2026-12-24T10:00:00.000Z" }
]
```

### GET /api/products/{id}

```bash
curl https://electronics-store-74363.onrender.com/api/products/1
```

```json
{ "id": 1, "name": "Wireless Mouse", "description": "Silent 2.4 GHz mouse with USB receiver", "price": 79.99, "category": "Accessories", "quantity": 25, "created_at": "2026-12-24T10:00:00.000Z" }
```

Not found (404):

```json
{ "error": "Product 99 not found" }
```

### POST /api/products

```bash
curl -X POST https://electronics-store-74363.onrender.com/api/products \
  -H "Content-Type: application/json" \
  -d '{"name":"Webcam 1080p","price":199.99,"category":"Accessories","quantity":4}'
```

Response 201:

```json
{ "id": 6, "name": "Webcam 1080p", "description": null, "price": 199.99, "category": "Accessories", "quantity": 4, "created_at": "2026-12-24T10:05:00.000Z" }
```

Validation error (400):

```json
{ "error": "\"price\" must be a number >= 0" }
```

### PUT /api/products/{id}

```bash
curl -X PUT https://electronics-store-74363.onrender.com/api/products/6 \
  -H "Content-Type: application/json" \
  -d '{"price":189.00,"quantity":10}'
```

Response 200:

```json
{ "id": 6, "name": "Webcam 1080p", "description": null, "price": 189, "category": "Accessories", "quantity": 10, "created_at": "2026-12-24T10:05:00.000Z" }
```

### DELETE /api/products/{id}

```bash
curl -X DELETE https://electronics-store-74363.onrender.com/api/products/6
```

Response: `204 No Content`

### GET /api/external-products

The backend calls the partner API (`PARTNER_API_URL`) and returns its products in the shared format.

Partner available:

```json
{
  "partner": "Victoria's Book Store (73927)",
  "available": true,
  "source": "https://book-store-73927.onrender.com/api/books",
  "fetchedAt": "2026-12-24T10:06:00.000Z",
  "products": [
    { "id": 1, "name": "Clean Code", "author": "Robert C. Martin", "description": null, "price": 129.99, "category": "Programming", "quantity": 7 }
  ]
}
```

Partner unavailable (the page shows a warning and our own products keep working):

```json
{
  "partner": "Victoria's Book Store (73927)",
  "available": false,
  "source": "https://book-store-73927.onrender.com/api/books",
  "error": "Partner API did not answer within 45 s",
  "products": []
}
```

## Running locally

Requirements: Node.js 18 or newer.

```bash
git clone https://github.com/vistula-team-project-74363/electronics-store-74363.git
cd electronics-store-74363
npm install
npm start
```

Open http://localhost:3000.

With no settings, the app uses **in-memory demo data**, so it runs without a database. To use a real database and the partner API, copy `.env.example`, set the variables in your shell or hosting dashboard, and start again:

| Variable | Meaning |
|---|---|
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_KEY` | Supabase publishable (anon) key |
| `PARTNER_API_URL` | Full URL of the partner's product list, e.g. `https://partner.onrender.com/api/books` |
| `PARTNER_NAME` | Name shown for the external supplier |
| `PARTNER_TIMEOUT_MS` | How long to wait for the partner (default 45000) |

To create the database table, run `database.sql` in Supabase (**SQL Editor → New query → Run**).

Automated check (starts two copies of the app that call each other, tests CRUD, both integration directions and a partner outage):

```bash
npm test
```

## Screenshots

**My application** – *Our products* from my own database (blue) and *External supplier products*, Victoria's books fetched through her REST API (orange):

![Odeinde Electronics Store showing local and external data](electronics-store.png)

**Partner's application** – Victoria's Book Store showing my electronics in its *External supplier products* section, which proves the integration works in both directions:

![Macpepple Book Store showing our products as external data](book-store.png)

## Project structure

```
server.js          Express server: REST API + static web interface
src/store.js       Database access (Supabase REST) or in-memory demo data
src/partner.js     Calls the partner REST API (timeout, error handling, last-known data)
public/            Web interface (index.html, app.js, style.css)
database.sql       Table, access policies and starting data for Supabase
test/smoke.js      End-to-end check of CRUD and the two-way integration
```
