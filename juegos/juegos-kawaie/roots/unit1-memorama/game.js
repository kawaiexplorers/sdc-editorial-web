const GAME_WIDTH = 960;
const GAME_HEIGHT = 540;

const MAGIC_WORDS = [
  "Hello",
  "Hi",
  "Please",
  "Thank you",
  "Sorry",
  "Goodbye",
  "Bye",
  "Welcome"
];

let moves = 0;
let pairsFound = 0;

const movesLabel = document.getElementById("moves-label");
const pairsLabel = document.getElementById("pairs-label");

function updateLabels() {
  movesLabel.textContent = `Moves: ${moves}`;
  pairsLabel.textContent = `Pairs: ${pairsFound}/${MAGIC_WORDS.length}`;
}

class MemoramaScene extends Phaser.Scene {
  constructor() {
    super("MemoramaScene");
    this.firstCard = null;
    this.secondCard = null;
    this.lockBoard = false;
    this.cards = [];
    this.resizeDebounce = null;
  }

  create() {
    moves = 0;
    pairsFound = 0;
    updateLabels();

    this.createBackground();
    this.createTitle();
    this.createCards();
    this.setupResizeHandling();
  }

  setupResizeHandling() {
    this.scale.on("resize", () => {
      if (this.resizeDebounce) this.resizeDebounce.remove(false);
      this.resizeDebounce = this.time.delayedCall(140, () => {
        this.scene.restart();
      });
    });

    this.events.once("shutdown", () => {
      this.scale.off("resize");
      if (this.resizeDebounce) this.resizeDebounce.remove(false);
    });
  }

  createBackground() {
    const width = this.scale.width;
    const height = this.scale.height;

    this.add.rectangle(width / 2, height / 2, width, height, 0xf8f0ff);

    for (let i = 0; i < 28; i++) {
      const x = Phaser.Math.Between(20, width - 20);
      const y = Phaser.Math.Between(20, height - 20);
      const size = Phaser.Math.Between(4, 12);
      const colors = [0xffc7df, 0xffe082, 0xb8f7d4, 0xb8e4ff, 0xd8c5ff];
      this.add.star(x, y, 5, size * 0.45, size, Phaser.Utils.Array.GetRandom(colors), 0.55);
    }
  }

  createTitle() {
    const width = this.scale.width;
    const titleSize = Phaser.Math.Clamp(Math.round(width * 0.038), 20, 34);
    const strokeSize = Phaser.Math.Clamp(Math.round(titleSize * 0.16), 3, 6);

    this.add.text(width / 2, 34, "Match the Magic Words!", {
      fontFamily: "Trebuchet MS, Arial",
      fontSize: `${titleSize}px`,
      fontStyle: "bold",
      color: "#5d3c86",
      stroke: "#ffffff",
      strokeThickness: strokeSize
    }).setOrigin(0.5);
  }

  createCards() {
    const width = this.scale.width;
    const height = this.scale.height;

    const cardValues = Phaser.Utils.Array.Shuffle([...MAGIC_WORDS, ...MAGIC_WORDS].map((word, index) => ({
      id: `${word}-${index}`,
      word
    })));

    const cols = 4;
    const rows = 4;
    const isSmall = width < 700;
    const boardTop = isSmall ? 72 : 86;
    const boardWidth = width * (isSmall ? 0.92 : 0.88);
    const boardHeight = height - boardTop - (isSmall ? 18 : 28);
    const gap = isSmall ? 9 : 14;
    const cardW = Math.min((boardWidth - gap * (cols - 1)) / cols, isSmall ? 160 : 178);
    const cardH = Math.min((boardHeight - gap * (rows - 1)) / rows, isSmall ? 102 : 106);
    const startX = width / 2 - ((cardW * cols + gap * (cols - 1)) / 2) + cardW / 2;
    const startY = boardTop + cardH / 2;

    cardValues.forEach((data, index) => {
      const col = index % cols;
      const row = Math.floor(index / cols);
      const x = startX + col * (cardW + gap);
      const y = startY + row * (cardH + gap);
      const card = this.createCard(x, y, cardW, cardH, data.word);
      this.cards.push(card);
    });
  }

  createCard(x, y, w, h, word) {
    const container = this.add.container(x, y);
    container.word = word;
    container.isFlipped = false;
    container.isMatched = false;

    const shadow = this.add.rectangle(5, 6, w, h, 0x9b7abb, 0.18).setOrigin(0.5);

    const front = this.add.rectangle(0, 0, w, h, 0xffffff)
      .setOrigin(0.5)
      .setStrokeStyle(4, 0xf7a8cc)
      .setVisible(false);

    const back = this.add.rectangle(0, 0, w, h, 0xf8b6d6)
      .setOrigin(0.5)
      .setStrokeStyle(4, 0xffffff);

    const star = this.add.star(0, -8, 5, 12, 30, 0xfff2a8).setStrokeStyle(3, 0xffffff);

    const question = this.add.text(0, 20, "?", {
      fontFamily: "Trebuchet MS, Arial",
      fontSize: `${Phaser.Math.Clamp(Math.floor(h * 0.38), 26, 40)}px`,
      fontStyle: "bold",
      color: "#ffffff",
      stroke: "#a46cc2",
      strokeThickness: 4
    }).setOrigin(0.5);

    const wordText = this.add.text(0, 0, word, {
      fontFamily: "Trebuchet MS, Arial",
      fontSize: `${Phaser.Math.Clamp(Math.floor(w * 0.125), 16, 24)}px`,
      fontStyle: "bold",
      color: "#5d3c86",
      align: "center",
      lineSpacing: 4,
      wordWrap: { width: w - 22, useAdvancedWrap: true }
    }).setOrigin(0.5).setVisible(false);

    container.add([shadow, front, back, star, question, wordText]);
    container.front = front;
    container.back = back;
    container.star = star;
    container.question = question;
    container.wordText = wordText;

    container.setSize(w, h);
    container.setInteractive({ useHandCursor: true });
    container.on("pointerdown", () => this.handleCardClick(container));

    return container;
  }

  handleCardClick(card) {
    if (this.lockBoard || card.isFlipped || card.isMatched) return;

    this.flipCard(card);

    if (!this.firstCard) {
      this.firstCard = card;
      return;
    }

    this.secondCard = card;
    moves++;
    updateLabels();
    this.checkForMatch();
  }

  flipCard(card) {
    card.isFlipped = true;

    this.tweens.add({
      targets: card,
      scaleX: 0,
      duration: 120,
      ease: "Power1",
      onComplete: () => {
        card.back.setVisible(false);
        card.star.setVisible(false);
        card.question.setVisible(false);
        card.front.setVisible(true);
        card.wordText.setVisible(true);

        this.tweens.add({
          targets: card,
          scaleX: 1,
          duration: 120,
          ease: "Back.Out"
        });
      }
    });
  }

  unflipCard(card) {
    this.tweens.add({
      targets: card,
      scaleX: 0,
      duration: 120,
      ease: "Power1",
      onComplete: () => {
        card.isFlipped = false;
        card.front.setVisible(false);
        card.wordText.setVisible(false);
        card.back.setVisible(true);
        card.star.setVisible(true);
        card.question.setVisible(true);

        this.tweens.add({
          targets: card,
          scaleX: 1,
          duration: 120,
          ease: "Back.Out"
        });
      }
    });
  }

  checkForMatch() {
    this.lockBoard = true;

    if (this.firstCard.word === this.secondCard.word) {
      this.markMatch(this.firstCard, this.secondCard);
    } else {
      this.time.delayedCall(750, () => {
        this.unflipCard(this.firstCard);
        this.unflipCard(this.secondCard);
        this.resetTurn();
      });
    }
  }

  markMatch(cardA, cardB) {
    [cardA, cardB].forEach(card => {
      card.isMatched = true;
      card.disableInteractive();

      this.tweens.add({
        targets: card,
        scale: 1.05,
        duration: 140,
        yoyo: true,
        ease: "Sine.easeInOut"
      });

      card.front.setStrokeStyle(5, 0x8be7a9);
      card.front.setFillStyle(0xf8fffb);
      card.wordText.setColor("#3d2b52");
      card.wordText.setStroke("#ffffff", 2);
    });

    pairsFound++;
    updateLabels();

    this.time.delayedCall(350, () => {
      this.resetTurn();
      if (pairsFound === MAGIC_WORDS.length) this.showWinMessage();
    });
  }

  resetTurn() {
    this.firstCard = null;
    this.secondCard = null;
    this.lockBoard = false;
  }

  showWinMessage() {
    const width = this.scale.width;
    const height = this.scale.height;
    const panelWidth = Math.min(560, width * 0.86);
    const panelHeight = Math.min(230, height * 0.5);
    const titleSize = Phaser.Math.Clamp(Math.round(width * 0.062), 34, 54);
    const textSize = Phaser.Math.Clamp(Math.round(width * 0.028), 18, 24);
    const buttonSize = Phaser.Math.Clamp(Math.round(width * 0.028), 18, 24);

    this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.35);
    this.add.rectangle(width / 2, height / 2, panelWidth, panelHeight, 0xffffff, 0.96)
      .setStrokeStyle(5, 0xffc7df);

    this.add.text(width / 2, height / 2 - panelHeight * 0.24, "You Win!", {
      fontFamily: "Trebuchet MS, Arial",
      fontSize: `${titleSize}px`,
      fontStyle: "bold",
      color: "#e94f97",
      stroke: "#ffffff",
      strokeThickness: 6
    }).setOrigin(0.5);

    this.add.text(width / 2, height / 2 + 2, `Great job! Moves: ${moves}`, {
      fontFamily: "Trebuchet MS, Arial",
      fontSize: `${textSize}px`,
      fontStyle: "bold",
      color: "#5d3c86"
    }).setOrigin(0.5);

    const button = this.add.text(width / 2, height / 2 + panelHeight * 0.3, "Play Again", {
      fontFamily: "Trebuchet MS, Arial",
      fontSize: `${buttonSize}px`,
      fontStyle: "bold",
      color: "#ffffff",
      backgroundColor: "#8c5fbf",
      padding: { x: 22, y: 12 }
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });

    button.on("pointerdown", () => this.scene.restart());
  }
}

const config = {
  type: Phaser.AUTO,
  parent: "game",
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: "#f8f0ff",
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH
  },
  scene: [MemoramaScene]
};

new Phaser.Game(config);
