const res = await fetch('http://localhost:3000/api/auth/login', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ email: 'you@example.com', password: 'a long passphrase you will remember', bearer: true }),
});
console.log(JSON.stringify(await res.json(), null, 2));
