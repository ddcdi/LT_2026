import { useEffect, useMemo, useRef, useState } from "react";

const BOARD_COLUMNS = 10;
const BOARD_ROWS = 7;
const SIDE_ROWS = BOARD_ROWS - 2;
const TOTAL_CELLS = BOARD_COLUMNS * 2 + SIDE_ROWS * 2;
const SAVE_DEBOUNCE_MS = 400;
const DRINKERS_PATH_CELLS = [
  { type: "sool", row: 3, column: 2 },
  { type: "water", row: 4, column: 3 },
  { type: "sool", row: 4, column: 4 },
  { type: "water", row: 5, column: 5 },
  { type: "sool", row: 6, column: 6 },
  { type: "water", row: 6, column: 7 },
];
const DRINKERS_PATH_IMAGES = {
  sool: "/images/sool.svg",
  water: "/images/water.svg",
};
const DRINKERS_PATH_LABELS = {
  sool: "술",
  water: "물",
};

function createBoardPath() {
  const cells = [];

  for (let column = 1; column <= BOARD_COLUMNS; column += 1) {
    cells.push({ row: 1, column });
  }

  for (let row = 2; row <= BOARD_ROWS - 1; row += 1) {
    cells.push({ row, column: BOARD_COLUMNS });
  }

  for (let column = BOARD_COLUMNS; column >= 1; column -= 1) {
    cells.push({ row: BOARD_ROWS, column });
  }

  for (let row = BOARD_ROWS - 1; row >= 2; row -= 1) {
    cells.push({ row, column: 1 });
  }

  return cells;
}

function readImageFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function uploadImageFile(file) {
  const dataUrl = await readImageFileAsDataUrl(file);
  const response = await fetch("/api/upload", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      fileName: file.name,
      dataUrl,
    }),
  });

  if (!response.ok) {
    throw new Error("이미지 저장에 실패했습니다.");
  }

  const result = await response.json();
  return result.url;
}

function createDefaultCellTexts() {
  return Array.from({ length: TOTAL_CELLS }, (_, index) =>
    index === 0 ? "시작" : "",
  );
}

function createDefaultBoard() {
  return {
    cellImages: Array(TOTAL_CELLS).fill(""),
    cellTexts: createDefaultCellTexts(),
    centerImage: "",
  };
}

function normalizeBoard(savedBoard) {
  const defaultBoard = createDefaultBoard();

  return {
    cellImages: Array.from(
      { length: TOTAL_CELLS },
      (_, index) => savedBoard?.cellImages?.[index] ?? "",
    ),
    cellTexts: Array.from(
      { length: TOTAL_CELLS },
      (_, index) => savedBoard?.cellTexts?.[index] ?? defaultBoard.cellTexts[index],
    ),
    centerImage: savedBoard?.centerImage ?? "",
  };
}

function BoardCell({
  cell,
  image,
  text,
  onPickImage,
  onClearImage,
  onChangeText,
}) {
  const inputRef = useRef(null);
  const label = cell.index === 0 ? "시작" : cell.index + 1;

  async function handleFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const imageUrl = await uploadImageFile(file);
    onPickImage(cell.index, imageUrl);
    event.target.value = "";
  }

  return (
    <div
      className="board-cell"
      style={{
        gridColumn: cell.column,
        gridRow: cell.row,
      }}
    >
      <button
        className="cell-image-button"
        type="button"
        onClick={() => inputRef.current?.click()}
      >
        {image ? (
          <>
            <img alt={`${label}번 칸`} src={image} />
            <span
              className="clear-button"
              role="button"
              tabIndex={0}
              onClick={(event) => {
                event.stopPropagation();
                onClearImage(cell.index);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  event.stopPropagation();
                  onClearImage(cell.index);
                }
              }}
            >
              삭제
            </span>
          </>
        ) : (
          <span className="image-placeholder">이미지</span>
        )}
      </button>
      <input
        aria-label={`${label}번 칸 글`}
        className="cell-text-input"
        placeholder={label}
        type="text"
        value={text}
        onChange={(event) => onChangeText(cell.index, event.target.value)}
      />
      <input
        ref={inputRef}
        accept="image/*"
        className="file-input"
        type="file"
        onChange={handleFileChange}
      />
    </div>
  );
}

function CenterImage({ image, onPickImage, onClearImage }) {
  const inputRef = useRef(null);

  async function handleFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const imageUrl = await uploadImageFile(file);
    onPickImage(imageUrl);
    event.target.value = "";
  }

  return (
    <button
      className="center-image"
      type="button"
      onClick={() => inputRef.current?.click()}
    >
      {image ? (
        <>
          <img alt="중앙 이미지" src={image} />
          <span
            className="clear-button"
            role="button"
            tabIndex={0}
            onClick={(event) => {
              event.stopPropagation();
              onClearImage();
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                event.stopPropagation();
                onClearImage();
              }
            }}
          >
            삭제
          </span>
        </>
      ) : (
        <span>가운데 큰 이미지 넣기</span>
      )}
      <input
        ref={inputRef}
        accept="image/*"
        className="file-input"
        type="file"
        onChange={handleFileChange}
      />
    </button>
  );
}

function DrinkersPath() {
  return (
    <>
      {DRINKERS_PATH_CELLS.map((pathCell, index) => (
        <div
          className="drinkers-path-cell"
          key={`${pathCell.type}-${index}`}
          style={{
            gridColumn: pathCell.column,
            gridRow: pathCell.row,
          }}
        >
          <img
            alt={DRINKERS_PATH_LABELS[pathCell.type]}
            src={DRINKERS_PATH_IMAGES[pathCell.type]}
          />
        </div>
      ))}
    </>
  );
}

export default function App() {
  const boardPath = useMemo(
    () => createBoardPath().map((cell, index) => ({ ...cell, index })),
    [],
  );
  const defaultBoard = useMemo(createDefaultBoard, []);
  const [cellImages, setCellImages] = useState(defaultBoard.cellImages);
  const [cellTexts, setCellTexts] = useState(defaultBoard.cellTexts);
  const [centerImage, setCenterImage] = useState(defaultBoard.centerImage);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let isActive = true;

    async function loadBoard() {
      try {
        const response = await fetch("/api/board");
        if (!response.ok) throw new Error("Failed to load board");

        const savedBoard = normalizeBoard(await response.json());
        if (!isActive) return;

        setCellImages(savedBoard.cellImages);
        setCellTexts(savedBoard.cellTexts);
        setCenterImage(savedBoard.centerImage);
      } catch {
        if (!isActive) return;
      } finally {
        if (isActive) setIsLoaded(true);
      }
    }

    loadBoard();

    return () => {
      isActive = false;
    };
  }, []);

  useEffect(() => {
    if (!isLoaded) return undefined;

    const timeoutId = window.setTimeout(() => {
      fetch("/api/board", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          cellImages,
          cellTexts,
          centerImage,
        }),
      }).catch(() => {});
    }, SAVE_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [cellImages, cellTexts, centerImage, isLoaded]);

  function handlePickCellImage(index, imageUrl) {
    setCellImages((currentImages) =>
      currentImages.map((currentImage, currentIndex) =>
        currentIndex === index ? imageUrl : currentImage,
      ),
    );
  }

  function handleClearCellImage(index) {
    setCellImages((currentImages) =>
      currentImages.map((currentImage, currentIndex) =>
        currentIndex === index ? "" : currentImage,
      ),
    );
  }

  function handleClearAllImages() {
    setCellImages(Array(TOTAL_CELLS).fill(""));
    setCenterImage("");
  }

  function handleChangeCellText(index, text) {
    setCellTexts((currentTexts) =>
      currentTexts.map((currentText, currentIndex) =>
        currentIndex === index ? text : currentText,
      ),
    );
  }

  return (
    <main className="app">
      <header className="app-header">
        <h1>주류마블</h1>
        <button type="button" onClick={handleClearAllImages}>
          이미지 전체 지우기
        </button>
      </header>

      <section
        className="board"
        aria-label={`${BOARD_COLUMNS}칸 x ${BOARD_ROWS}칸 주류마블 보드`}
      >
        {boardPath.map((cell) => (
          <BoardCell
            key={cell.index}
            cell={cell}
            image={cellImages[cell.index]}
            text={cellTexts[cell.index]}
            onPickImage={handlePickCellImage}
            onClearImage={handleClearCellImage}
            onChangeText={handleChangeCellText}
          />
        ))}

        <CenterImage
          image={centerImage}
          onPickImage={setCenterImage}
          onClearImage={() => setCenterImage("")}
        />
        <DrinkersPath />
      </section>
    </main>
  );
}
