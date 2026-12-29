# Next Home

Plan your next home in Singapore: what you can afford, homes that fit, loans side by side, every fee, and the dates and cash for each step. For people selling and buying, or just buying.

Everything runs in the browser. Answers are never sent anywhere.

## Run it

```
python -m http.server 4173 --bind 127.0.0.1
```

Then open http://localhost:4173.

## Update the figures

```
node update.mjs
```

This reads SORA (MAS), stamp duty, property tax and income tax (IRAS), flat sales and rents (HDB, data.gov.sg) and bank packages (PropertyKanguru). Rules that no site publishes in a readable form are in `settings.js`, each with its source.

For condo and landed sales, get a free access key from [URA](https://eservice.ura.gov.sg/maps/api/) and save it in `ura-key.txt`. Git ignores that file.

## Publish it

1. In the repository settings, open **Pages** and set the source to **GitHub Actions**.
2. Optional: under **Secrets and variables, Actions**, add `URA_KEY`.

The site then updates itself four times a day.

## Test it

```
node test.mjs
```

Estate photos are from Wikimedia Commons. Each author and licence is in `estates.js` and on the Rates and sources page.

Estimates only, not financial advice.
