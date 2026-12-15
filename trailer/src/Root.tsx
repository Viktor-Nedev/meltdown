import { Composition, Still } from 'remotion';
import { Trailer } from './Trailer';
import { Thumbnail } from './Thumbnail';
import { FPS, H, TOTAL_SECONDS, W } from './timing';

export const RemotionRoot = () => {
  return (
    <>
      <Composition id="Trailer" component={Trailer} durationInFrames={TOTAL_SECONDS * FPS} fps={FPS} width={W} height={H} />
      <Still id="Thumbnail" component={Thumbnail} width={1280} height={720} />
    </>
  );
};
