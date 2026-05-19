# frontend-repo

React + Vite frontend. Calls the lambda backend (either the local Express server or LocalStack's API Gateway).

## Quick start

```bash
npm install
npm run dev
```

Opens at `http://localhost:5173`.

By default it calls `http://localhost:3001` (the Express server in `lambda-repo`).

## Switching to LocalStack API Gateway

After running `npm run local:deploy` in `cdk-repo`, copy the printed API URL and put it in `.env.local`:

```bash
echo 'VITE_API_URL=http://localhost:4566/restapis/<id>/dev/_user_request_' > .env.local
```

Restart `npm run dev`.

## Switching to real AWS

Same pattern — set `VITE_API_URL` to the deployed API Gateway URL.
