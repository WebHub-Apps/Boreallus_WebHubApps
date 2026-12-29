// A small server function. Vercel runs it when the app asks for /api/hello.
// Code in this folder stays on the server, so secret keys are safe to use here:
//   const key = process.env.ANTHROPIC_API_KEY;
// Never send a secret key back in the answer.

export function GET() {
  return Response.json({ message: 'The server is working.' });
}
