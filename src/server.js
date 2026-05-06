const app = require('./app');

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`生産管理DXシステム 起動完了 -> http://localhost:${PORT}`);
  console.log(`管理者メニュー -> http://localhost:${PORT}/admin`);
});
