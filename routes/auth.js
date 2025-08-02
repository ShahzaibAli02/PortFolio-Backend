const express = require("express");
const router = express.Router();

// Hardcoded admin credentials
const adminUser = {
  email: process.env.ADMIN_EMAIL,
  password: process.env.ADMIN_PASSWORD,
};

router.post("/login", (req, res) => {
  const { email, password } = req.body;

  if (email === adminUser.email && password === adminUser.password) {
    return res.json({ success: true, message: "Login successful" });
  }

  return res
    .status(401)
    .json({ success: false, message: "Invalid credentials" });
});

module.exports = router;
