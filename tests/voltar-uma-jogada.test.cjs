const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const { createContext, runInContext } = require("node:vm");
const { EventEmitter } = require("node:events");

function prepararJogo() {
  const contexto = createContext();
  for (const arquivo of ["tile.js", "grid.js", "game_manager.js"]) {
    const codigo = readFileSync(join(__dirname, "..", "js", arquivo), "utf8");
    runInContext(codigo, contexto, { filename: arquivo });
  }
  // A peça nova tem sempre o mesmo valor e aparece na primeira casa livre.
  runInContext("Math.random = () => 0;", contexto);

  const linhas = [
    [2, 2, null, null],
    [4, 2, 2, null],
    [null, null, null, null],
    [null, null, null, null],
  ];
  const cells = linhas[0].map((_, x) =>
    linhas.map((linha, y) =>
      linha[x] === null ? null : { position: { x, y }, value: linha[x] }
    )
  );

  class Armazenamento {
    getGameState() {
      return { grid: { size: 4, cells }, score: 10, over: false, won: false, keepPlaying: false };
    }
    getBestScore() { return 0; }
    setBestScore() {}
    setGameState() {}
  }

  class Tela {
    actuate() {}
  }

  return new contexto.GameManager(4, EventEmitter, Tela, Armazenamento);
}

function lerTabuleiroEPontos(jogo) {
  return {
    tabuleiro: Array.from({ length: jogo.size }, (_, y) =>
      Array.from({ length: jogo.size }, (_, x) =>
        jogo.grid.cellContent({ x, y })?.value ?? null
      )
    ),
    pontos: jogo.score,
  };
}

test("Voltar uma jogada restaura o tabuleiro e os pontos antes da fusão", () => {
  const jogo = prepararJogo();
  const antesDaJogada = lerTabuleiroEPontos(jogo);

  jogo.inputManager.emit("move", 3); // Esquerda
  assert.equal(jogo.score, 18, "A jogada de preparação deve juntar peças e somar pontos.");

  jogo.inputManager.emit("undo");

  assert.deepEqual(
    lerTabuleiroEPontos(jogo),
    antesDaJogada,
    "O primeiro toque deve restaurar o tabuleiro e os pontos de antes da jogada."
  );
});

test("Tocar em Voltar uma jogada duas vezes desfaz somente a última jogada", () => {
  const jogo = prepararJogo();
  jogo.inputManager.emit("move", 3); // Esquerda
  const antesDaUltimaJogada = lerTabuleiroEPontos(jogo);

  jogo.inputManager.emit("move", 1); // Direita
  assert.equal(jogo.score, 26, "As duas jogadas de preparação devem juntar peças e somar pontos.");

  jogo.inputManager.emit("undo");
  const depoisDoPrimeiroToque = lerTabuleiroEPontos(jogo);
  jogo.inputManager.emit("undo");

  assert.deepEqual(
    depoisDoPrimeiroToque,
    antesDaUltimaJogada,
    "Para conferir o segundo toque, o primeiro precisa desfazer a última jogada."
  );
  assert.deepEqual(
    lerTabuleiroEPontos(jogo),
    depoisDoPrimeiroToque,
    "O segundo toque deve manter o tabuleiro e os pontos deixados pelo primeiro."
  );
});
