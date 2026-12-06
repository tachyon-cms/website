// Publishes the title, and only if nothing else in the draft has moved on.
const res = await fetch(new URL(`/api/posts/${process.env.TIDES}/publish`, process.env.TACHYON_SERVER), {
  method: 'POST',
  headers: {
    authorization: `Bearer ${process.env.TACHYON_API_KEY}`,
    'content-type': 'application/json',
  },
  body: JSON.stringify({ onlyFields: ['title'] }),
});
const body = await res.json();
// A 409 with code "outside" names the fields that held it back; a person should look.
if (res.status === 409 && body.code === 'outside') console.error(`not published: ${body.fields.join(', ')} changed too`);
else if (!res.ok) throw new Error(`${res.status}: ${body.detail}`);
console.log(JSON.stringify(body, null, 2));
