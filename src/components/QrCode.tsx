// QR code dessiné sur l'appareil (bibliothèque « qrcode », sans réseau), pour l'appairage d'essai (lot 7.0).
import { create } from 'qrcode';
import { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

const MARGIN = 4; // zone blanche autour, demandée par la norme QR

export function qrInfo(text: string): { size: number; version: number } {
  const qr = create(text, { errorCorrectionLevel: 'M' });
  return { size: qr.modules.size, version: qr.version };
}

export function QrCode({ text, width = 280 }: { text: string; width?: number }) {
  const { size, d } = useMemo(() => {
    const qr = create(text, { errorCorrectionLevel: 'M' });
    const n = qr.modules.size;
    let path = '';
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) if (qr.modules.data[y * n + x]) path += `M${x + MARGIN} ${y + MARGIN}h1v1h-1z`;
    return { size: n + 2 * MARGIN, d: path };
  }, [text]);
  return (
    <View style={{ alignSelf: 'center' }}>
      <Svg width={width} height={width} viewBox={`0 0 ${size} ${size}`}>
        <Rect width={size} height={size} fill="#FFFFFF" />
        <Path d={d} fill="#000000" />
      </Svg>
    </View>
  );
}
