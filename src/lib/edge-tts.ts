import { Buffer } from 'node:buffer';
import { WebSocket } from 'ws';

const baseUrl = 'speech.platform.bing.com/consumer/speech/synthesize/readaloud';
const token = '6A5AA1D4EAFF4E9FB37E23D68491D6F4';
const webSocketURL = `wss://${baseUrl}/edge/v1?TrustedClientToken=${token}`;

function uuid() {
  return crypto.randomUUID().replaceAll('-', '');
}

export function edgeTts(
  text: string,
  options: { voice?: string; rate?: string; pitch?: string; volume?: string } = {},
): Promise<Buffer> {
  const {
    voice = 'en-US-AndrewMultilingualNeural',
    volume = '+0%',
    rate = '+0%',
    pitch = '+0Hz',
  } = options;

  return new Promise<Buffer>((resolve, reject) => {
    const ws = new WebSocket(`${webSocketURL}&ConnectionId=${uuid()}`, {
      host: 'speech.platform.bing.com',
      origin: 'chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/103.0.5060.66 Safari/537.36 Edg/103.0.1264.44',
      },
    });

    const audioData: Buffer[] = [];

    ws.on('message', (rawData, isBinary) => {
      if (!isBinary) {
        const data = rawData.toString('utf8');
        if (data.includes('turn.end')) {
          resolve(Buffer.concat(audioData));
          ws.close();
        }
        return;
      }
      const data = rawData as Buffer;
      const separator = 'Path:audio\r\n';
      const idx = data.indexOf(separator);
      if (idx !== -1) {
        audioData.push(data.subarray(idx + separator.length));
      }
    });

    ws.on('error', reject);

    const speechConfig = JSON.stringify({
      context: {
        synthesis: {
          audio: {
            metadataoptions: { sentenceBoundaryEnabled: false, wordBoundaryEnabled: false },
            outputFormat: 'audio-24khz-48kbitrate-mono-mp3',
          },
        },
      },
    });

    const configMessage = `X-Timestamp:${Date()}\r\nContent-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n${speechConfig}`;

    ws.on('open', () => {
      ws.send(configMessage, { compress: true }, (configError) => {
        if (configError) return reject(configError);

        const ssmlMessage =
          `X-RequestId:${uuid()}\r\nContent-Type:application/ssml+xml\r\n` +
          `X-Timestamp:${Date()}Z\r\nPath:ssml\r\n\r\n` +
          `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='en-US'>` +
          `<voice name='${voice}'><prosody pitch='${pitch}' rate='${rate}' volume='${volume}'>` +
          `${text}</prosody></voice></speak>`;

        ws.send(ssmlMessage, { compress: true }, (ssmlError) => {
          if (ssmlError) reject(ssmlError);
        });
      });
    });
  });
}
