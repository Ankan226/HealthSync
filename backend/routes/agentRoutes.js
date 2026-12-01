const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const agent = require("../services/agentService");

const router = express.Router();
router.use(authMiddleware);

router.use((req, res, next) =>
  req.user.role === "patient" ? next() : res.status(403).json({ success: false, message: "Only patients can use the booking assistant." })
);

const hits = new Map();
router.use((req, res, next) => {
  const key = req.user.userId;
  const now = Date.now();
  const recent = (hits.get(key) || []).filter((t) => now - t < 60000);
  if (recent.length >= 40) return res.status(429).json({ success: false, message: "You're going a bit fast. Please wait a moment." });
  recent.push(now);
  hits.set(key, recent);
  next();
});

const wrap = (fn) => async (req, res) => {
  try {
    res.status(200).json(await fn(req));
  } catch (e) {
    const status = e.status || 500;
    if (status === 500) console.error("Agent error:", e.message); 
    res.status(status).json({
      success: false,
      message: status === 500 ? "The assistant ran into a problem. Please try again or book manually." : e.message,
    });
  }
};

router.get("/status", wrap(() => agent.getStatus()));
router.post("/start", wrap((req) => agent.startSession(req.user.userId, req.body?.message)));
router.post("/:id/message", wrap((req) => agent.sendMessage(req.user.userId, req.params.id, req.body?.message, req.headers.authorization)));
router.post("/:id/action", wrap((req) => agent.runAction(req.user.userId, req.params.id, req.body?.action, req.body?.payload, req.headers.authorization)));
router.post("/:id/payment", wrap((req) => agent.submitPayment(req.user.userId, req.params.id, req.body, req.headers.authorization)));

module.exports = router;