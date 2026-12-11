(() => {
  const root = new URL('./ocr/', document.baseURI);
  let load;
  let busy = false;
  function engine() {
    if (globalThis.Tesseract) return Promise.resolve();
    load ??= new Promise((ok, fail) => {
      const s = document.createElement('script');
      s.src = new URL('tesseract.min.js', root);
      s.onload = ok;
      s.onerror = () => { s.remove(); fail(new Error('OCR indisponible')); };
      document.head.append(s);
    }).catch(error => { load = undefined; throw error; });
    return load;
  }
  async function normalized(bytes) {
    const url = URL.createObjectURL(new Blob([bytes]));
    try {
      const photo = new Image();
      await new Promise((resolve, reject) => {
        photo.onload = resolve;
        photo.onerror = reject;
        photo.src = url;
      });
      const scale = Math.min(1, 1800 / Math.max(photo.naturalWidth, photo.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(photo.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(photo.naturalHeight * scale));
      canvas.getContext('2d').drawImage(photo, 0, 0, canvas.width, canvas.height);
      return canvas;
    } finally { URL.revokeObjectURL(url); }
  }
  globalThis.cmProReadPlate = async bytes => {
    if (busy) throw new Error('Une lecture est déjà en cours.');
    busy = true;
    let worker;
    let timeout;
    let cancelled = false;
    try {
      return await Promise.race([
        (async () => {
          const image = await normalized(bytes);
          await engine();
          if (cancelled) throw new Error('Lecture interrompue.');
          worker = await Tesseract.createWorker('eng', 1, {
            workerPath: new URL('worker.min.js', root).href,
            corePath: new URL('tesseract-core-lstm.js', root).href,
            langPath: root.href.replace(/\/$/, ''),
            workerBlobURL: false
          });
          if (cancelled) { await worker.terminate(); worker = undefined; throw new Error('Lecture interrompue.'); }
          await worker.setParameters({ tessedit_pageseg_mode: '11' });
          const result = await worker.recognize(image);
          return result.data.text;
        })(),
        new Promise((_, no) => {
          timeout = setTimeout(() => { cancelled = true; no(new Error('Lecture trop longue.')); }, 45000);
        })
      ]);
    } finally {
      clearTimeout(timeout);
      try { if (worker) await worker.terminate(); } finally { busy = false; }
    }
  };
})();
