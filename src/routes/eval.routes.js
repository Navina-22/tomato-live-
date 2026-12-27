
const express = require("express");
const router = express.Router();

const {
    createEvalActors
} = require("../controllers/eval.controller");

router.post("/actors", createEvalActors);

module.exports = router;
