// 共有された天鳳の画面から、4人の名札を切り出す（ブラウザ専用）

const CROP_SIZE = 448;
// ウィンドウごと共有したときに写り込む、タブとアドレスバーの高さの目安
const BROWSER_BAR = 100;
const SETTLE_MS = 500;

/**
 * 画面の中の卓の中心と、そこから名札までの距離、切り出す正方形の一辺を求める。
 * 卓は縦横比がほぼ一定で、横長の画面では縦いっぱい、縦長の画面では上端に寄せて描かれる。
 */
export function locateTable(width: number, height: number, barHeight = 0) {
  const table = Math.min(height, width * 0.92);
  const top = Math.min(height - table, barHeight);
  return { x: width / 2, y: top + table / 2, offset: table * 0.075, size: table * 0.26 };
}

/** Chrome / Brave の選択ダイアログで、タブかウィンドウを選んでもらう */
export async function chooseScreen(): Promise<MediaStream> {
  const options: DisplayMediaStreamOptions & Record<string, unknown> = {
    video: { displaySurface: "browser", width: { ideal: 3840 }, height: { ideal: 2160 } },
    audio: false,
    selfBrowserSurface: "exclude",
    monitorTypeSurfaces: "exclude",
    surfaceSwitching: "include",
  };
  // 選んだあとも、天鳳ではなくこのページを表示したままにする
  const Controller = (
    window as unknown as {
      CaptureController?: new () => { setFocusBehavior(behavior: string): void };
    }
  ).CaptureController;
  if (Controller) {
    const controller = new Controller();
    controller.setFocusBehavior("no-focus-change");
    options.controller = controller;
  }
  return navigator.mediaDevices.getDisplayMedia(options);
}

/**
 * 天鳳の名札は卓の中央を囲み、席ごとに90度ずつ回っている。
 * 画面を回して各席を正立させると、名札は必ず中央の右下に来るので、そこを拡大する。
 * 戻り値は 自分・下家・対面・上家 の順の JPEG（data URL）。
 */
export function cropSeats(
  source: CanvasImageSource,
  { x, y, offset, size }: ReturnType<typeof locateTable>
): string[] {
  const scale = CROP_SIZE / size;
  return [0, 1, 2, 3].map((seat) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = CROP_SIZE;
    const g = canvas.getContext("2d");
    if (!g) throw new Error("canvas を使えません");
    g.imageSmoothingQuality = "high";
    // 名札は背景に溶け込む薄い灰色なので、明るくして文字を立たせる
    g.filter = "grayscale(1) brightness(1.8) contrast(1.6)";
    g.scale(scale, scale);
    g.translate(-offset, -offset);
    g.rotate((seat * Math.PI) / 2);
    g.drawImage(source, -x, -y);
    return canvas.toDataURL("image/jpeg", 0.9);
  });
}

export async function captureSeats(stream: MediaStream): Promise<string[]> {
  const video = document.createElement("video");
  video.muted = true;
  video.srcObject = stream;
  try {
    await video.play();
    // 共有を始めた直後は映像の解像度が切り替わるので、落ち着くのを待ってから1コマに固定する
    await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
    const frame = await createImageBitmap(video);
    const isWindow = stream.getVideoTracks()[0].getSettings().displaySurface === "window";
    const barHeight = isWindow ? BROWSER_BAR * window.devicePixelRatio : 0;
    return cropSeats(frame, locateTable(frame.width, frame.height, barHeight));
  } finally {
    video.srcObject = null;
  }
}
