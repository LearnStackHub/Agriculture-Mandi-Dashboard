# Daily Mandi Prices – Farmer Visual Dashboard

This is a very small, static web app that reads daily mandi price data from the
Government of India open data API and shows it in a **simple, visual dashboard**
for farmers (states, districts, mandis, commodities).

The data is from the resource:

- **Title**: Current Daily Price of Various Commodities from Various Markets (Mandi)
- **Resource ID**: `9ef84268-d588-465a-a308-a864a43d0070`
- **Source**: data.gov.in

## How to run

Because of CORS restrictions on `data.gov.in`, the browser cannot call that API
directly. A **tiny Node.js backend** (`server.js`) is provided to fetch the data
and serve it to the frontend.

1. Install Node.js (if not already installed).
2. Open a terminal / CMD in the `AGGr` folder.
3. Install dependencies:
   - `npm install`
4. Start the server:
   - `npm start`
5. Open your browser at:
   - `http://localhost:3000`
6. Click **“Load Latest Prices”** inside the page.

## What the dashboard shows

- **Filter panel**:
  - State
  - District
  - Market (Mandi)
  - Commodity
  - Max number of records to fetch
- **Bar chart** (using Chart.js from CDN):
  - Groups by *Commodity – Market*.
  - Shows **Min**, **Modal**, and **Max** price (₹ per quintal).
- **Detail table**:
  - State, District, Market, Commodity, Variety, Grade
  - Arrival Date
  - Min, Max, Modal price

All filters update **both** the chart and the table immediately.

## API usage

The app calls:

```text
GET https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070
  ?api-key=YOUR_KEY
  &format=json
  &limit=500
```

- In this demo, the public sample key from data.gov.in docs is used in `app.js`.
- For a real production deployment, you should:
  - Keep the API key on a **backend server**, not in the browser.
  - Have your backend call data.gov.in, then send only the needed data to the UI.

## Customising for your farmers

- Change the **default limit** in `index.html` (`limit-input`) or in `app.js`.
- Add **pre-defined filters** (for example, always show one State or one Market).
- Change Chart.js options inside `app.js` to:
  - Show only Modal price,
  - Or change colours, labels, and tooltips to your preferred language.

## Built by

This project is created by **Dattakumar**.

Part of the learning resources from **LearnStackHub**  
https://learnstackhub.com

