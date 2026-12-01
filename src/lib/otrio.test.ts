import assert from "node:assert/strict";
import test from "node:test";
import {
  checkWin,
  createEmptyBoard,
  createInitialInventories,
  hasAnyLegalMove,
  isValidMove,
} from "./otrio.ts";

test("detects concentric bullseye win", () => {
  const board = createEmptyBoard();
  board[4].small = 1;
  board[4].medium = 1;
  board[4].large = 1;

  const win = checkWin(board, 1);
  assert.ok(win);
  assert.equal(win.type, "concentric");
  assert.equal(win.winner, 1);
  assert.equal(win.cells.length, 3);
  assert.equal(checkWin(board, 2), null);
});

test("detects same-size line win", () => {
  const board = createEmptyBoard();
  board[0].medium = 2;
  board[4].medium = 2;
  board[8].medium = 2;

  const win = checkWin(board, 2);
  assert.ok(win);
  assert.equal(win.type, "same-size");
  assert.equal(win.winner, 2);
  assert.deepEqual(
    win.cells.map((c) => c.cellIndex),
    [0, 4, 8]
  );
});

test("detects ascending sequence win", () => {
  const board = createEmptyBoard();
  board[0].small = 1;
  board[1].medium = 1;
  board[2].large = 1;

  const win = checkWin(board, 1);
  assert.ok(win);
  assert.equal(win.type, "ascending");
  assert.equal(win.winner, 1);
});

test("detects descending sequence win on anti-diagonal", () => {
  const board = createEmptyBoard();
  board[2].large = 2;
  board[4].medium = 2;
  board[6].small = 2;

  const win = checkWin(board, 2);
  assert.ok(win);
  assert.equal(win.type, "descending");
  assert.equal(win.winner, 2);
});

test("validates moves and detects exhausted inventory", () => {
  const board = createEmptyBoard();
  const inventories = createInitialInventories();

  assert.equal(isValidMove(board, inventories, 1, 0, "small").ok, true);
  board[0].small = 1;
  assert.equal(isValidMove(board, inventories, 2, 0, "small").ok, false);

  inventories[1].small = 0;
  assert.equal(isValidMove(board, inventories, 1, 1, "small").ok, false);

  inventories[1].medium = 0;
  inventories[1].large = 0;
  assert.equal(hasAnyLegalMove(board, inventories[1]), false);
});
