import {recipientSiteOrigin} from '../routing/production';
import {useEffect, useRef} from 'react';
import {QRCodeSVG} from 'qrcode.react';
import {defaultQrDesign} from './design';
import {qrMatrix, renderQrSvg, verifyQrImage} from './render';

export default function EditQrAsset({path, onReady}: {path: string; onReady: (png: string) => void}) {
  const reference = useRef<SVGSVGElement>(null);
  const url = new URL(path, recipientSiteOrigin(location.origin)).href;
  useEffect(() => {
    let active = true;
    async function prepare() {
      try {
        const svg = renderQrSvg(qrMatrix(reference.current!), defaultQrDesign);
        const {png} = await verifyQrImage(svg, url);
        if (!active) return;
        const reader = new FileReader();
        reader.onload = () => {if (active) onReady(String(reader.result).split(',')[1]);};
        reader.onerror = () => {if (active) onReady('');};
        reader.readAsDataURL(png);
      } catch {
        if (active) onReady('');
      }
    }
    void prepare();
    return () => {active = false;};
  }, [url, onReady]);
  return <span hidden aria-hidden="true"><QRCodeSVG ref={reference} value={url} level="H" marginSize={4} size={256}/></span>;
}
