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

This reads SORA (MAS), loan limits (MoneySense), CPF rates and the main housing grants (CPF), stamp duty, property tax, income tax and GST (IRAS), flat sales and rents (HDB, data.gov.sg) and bank packages (PropertyKanguru). On Windows, `Open Next Home.cmd` updates and opens the app in one go.

Rules that no page lets a program read are in `settings.js`, each with its source. Compare them once a year, then change `RULES_CHECKED`. GitHub fails its daily run, and emails you, if that is overdue or a source has not updated for a week.

Listings are never copied by a program: PropertyGuru and 99.co do not allow it. The app opens their live results with your filters set, and you paste back what you like.

For condo and landed sales, get a free access key from [URA](https://eservice.ura.gov.sg/maps/api/) and save it in `ura-key.txt`. Git ignores that file.

## Publish it

1. In the repository settings, open **Pages** and set the source to **GitHub Actions**.
2. Optional: under **Secrets and variables, Actions**, add `URA_KEY`.

The site then updates itself every day.

## Test it

```
node test.mjs
```

Estate photos are from Wikimedia Commons. Each author and licence is in `estates.js` and on the Rates and sources page.

Estimates only, not financial advice.
