import Phaser from "phaser";

type LoaderWithState = Phaser.Loader.LoaderPlugin & {
  isLoading?: () => boolean;
};

export function isSceneLoaderBusy(scene: Phaser.Scene): boolean {
  const loader = scene.load as LoaderWithState;
  return typeof loader.isLoading === "function" ? loader.isLoading() : false;
}
