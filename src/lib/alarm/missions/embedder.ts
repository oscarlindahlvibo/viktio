import { FilesetResolver, ImageEmbedder } from '@mediapipe/tasks-vision';

let embedder: Promise<ImageEmbedder> | undefined;

export function warmImageEmbedder() {
  if (!embedder) {
    const base = import.meta.env.BASE_URL;
    embedder = FilesetResolver.forVisionTasks(`${base}mediapipe`)
      .then((files) => ImageEmbedder.createFromOptions(files, {
        baseOptions: { modelAssetPath: `${base}models/mobilenet_v3_small_embedder.tflite`, delegate: 'CPU' },
        runningMode: 'IMAGE',
        l2Normalize: true,
      }))
      .then((model) => {
        // Initialize the image path while the camera is opening, before the first capture.
        const frame = document.createElement('canvas');
        frame.width = frame.height = 224;
        try {
          model.embed(frame);
          return model;
        } catch (error) {
          model.close();
          throw error;
        }
      })
      .catch((error: unknown) => {
        embedder = undefined;
        throw error;
      });
  }
  return embedder;
}

export async function embedImage(image: HTMLCanvasElement): Promise<number[]> {
  const model = await warmImageEmbedder();
  const embedding = model.embed(image).embeddings[0]?.floatEmbedding;
  if (!embedding?.length) throw new Error('Missing float embedding');
  return Array.from(embedding);
}
