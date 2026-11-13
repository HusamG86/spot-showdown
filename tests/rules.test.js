const test = require("node:test");
const assert = require("node:assert/strict");
const rules = require("../web/rules.js");

test("regulation win after all kicks", function () {
  assert.equal(rules.winnerFor([3, 1], [5, 5], 5), 0);
  assert.equal(rules.winnerFor([1, 3], [5, 5], 5), 1);
});

test("early clinch before all kicks", function () {
  assert.equal(rules.winnerFor([3, 0], [3, 3], 5), 0);
  assert.equal(rules.winnerFor([0, 3], [3, 3], 5), 1);
});

test("incomplete sudden-death round has no winner", function () {
  assert.equal(rules.winnerFor([3, 2], [6, 5], 5), -1);
  assert.equal(rules.winnerFor([2, 3], [5, 6], 5), -1);
});

test("completed sudden-death round decides", function () {
  assert.equal(rules.winnerFor([4, 3], [6, 6], 5), 0);
  assert.equal(rules.winnerFor([3, 4], [6, 6], 5), 1);
});

test("ties stay open", function () {
  assert.equal(rules.winnerFor([0, 0], [5, 5], 5), -1);
  assert.equal(rules.winnerFor([3, 3], [6, 6], 5), -1);
});

test("round labels cover regulation, final and sudden death", function () {
  assert.equal(rules.roundLabelFor([0, 0], 5), "ROUND 1");
  assert.equal(rules.roundLabelFor([4, 4], 5), "ROUND 5");
  assert.equal(rules.roundLabelFor([5, 4], 5), "FINAL ROUND");
  assert.equal(rules.roundLabelFor([5, 5], 5), "SUDDEN DEATH 1");
  assert.equal(rules.roundLabelFor([6, 6], 5), "SUDDEN DEATH 2");
});

function fresh() {
  return {
    games: 0, wins: 0, losses: 0, goals: 0, saves: 0, streak: 0, best: 0,
    onlineGames: 0, onlineWins: 0, onlineLosses: 0, localGames: 0, cupsWon: 0
  };
}

test("AI win credits totals and streak", function () {
  const s = fresh();
  rules.creditMatch(s, { mode: "ai", winner: 0, playerIndex: 0, score: [3, 1], saves: [2, 0] });
  assert.deepEqual([s.games, s.wins, s.goals, s.saves, s.streak, s.best], [1, 1, 3, 2, 1, 1]);
});

test("AI loss resets streak", function () {
  const s = fresh(); s.streak = 4; s.best = 4;
  rules.creditMatch(s, { mode: "ai", winner: 1, playerIndex: 0, score: [1, 3], saves: [0, 2] });
  assert.deepEqual([s.losses, s.streak, s.best], [1, 0, 4]);
});

test("online credits player index 1 and its record", function () {
  const s = fresh();
  rules.creditMatch(s, { mode: "online", winner: 1, playerIndex: 1, score: [1, 3], saves: [0, 2] });
  assert.deepEqual([s.games, s.wins, s.onlineGames, s.onlineWins, s.goals, s.saves], [1, 1, 1, 1, 3, 2]);
});

test("local counts only localGames", function () {
  const s = fresh();
  rules.creditMatch(s, { mode: "local", winner: 0, playerIndex: 0, score: [3, 1], saves: [2, 0] });
  assert.deepEqual([s.games, s.localGames, s.wins, s.goals, s.streak], [1, 1, 0, 0, 0]);
});

test("cup final win increments cupsWon", function () {
  const s = fresh();
  rules.creditMatch(s, { mode: "cup", winner: 0, playerIndex: 0, score: [4, 2], saves: [1, 0], cupChampion: true });
  assert.deepEqual([s.games, s.wins, s.cupsWon, s.goals, s.saves], [1, 1, 1, 4, 1]);
});
