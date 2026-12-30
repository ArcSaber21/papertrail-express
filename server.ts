import express from "express";
import { DatabaseSync } from "node:sqlite";
import { createApp } from "./api";
const app = createApp(new DatabaseSync(process.env.DB_FILE ?? "orders.sqlite"));
app.use(express.static("dist"));
app.get("/track", (_, res) =>
  res.sendFile("dist/index.html", { root: process.cwd() }),
);
app.listen(Number(process.env.PORT ?? 3000), () =>
  console.log("PaperTrail ready"),
);
