// Şifreli sürümün kapısı: anahtarı linkten alır, içeriği çözer, siteyi başlatır.
(() => {
  const SAKLA = "defter-anahtar:" + location.pathname;
  const yaz = new TextEncoder();
  const linkte = (location.hash.match(/^#([a-z2-9]{32})$/) || [])[1];
  let gizli = linkte;
  try { gizli = linkte || localStorage.getItem(SAKLA); } catch {}

  function mesaj(metin, tekrar) {
    const kilit = document.getElementById("kilit");
    kilit.hidden = false;
    document.getElementById("kilit-soru").textContent = metin;
    const kutu = document.getElementById("kilit-secenekler");
    kutu.textContent = "";
    if (tekrar) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = "Tekrar dene";
      b.onclick = () => location.reload();
      kutu.appendChild(b);
    }
  }

  // Bağlantı koparsa iki kez daha dener. ilerle(0..1) indirme oranını bildirir.
  async function indir(yol, ilerle) {
    for (let deneme = 0; ; deneme++) {
      try {
        const r = await fetch(yol);
        if (!r.ok) throw new Error(yol + ": " + r.status);
        const boyut = Number(r.headers.get("content-length"));
        if (!ilerle || !r.body || !boyut) return new Uint8Array(await r.arrayBuffer());
        const okur = r.body.getReader(), parcalar = [];
        let alinan = 0;
        for (;;) {
          const { done, value } = await okur.read();
          if (done) break;
          parcalar.push(value);
          alinan += value.length;
          ilerle(Math.min(1, alinan / boyut));
        }
        return new Uint8Array(await new Blob(parcalar).arrayBuffer());
      } catch (e) {
        if (deneme === 2) throw e;
        await new Promise((s) => setTimeout(s, 800 * (deneme + 1)));
      }
    }
  }

  async function basla() {
    if (!gizli) return mesaj("Bu sayfa özel bir linkle açılıyor. Sana gelen linkin tamamına dokun ♥");

    const ham = await crypto.subtle.digest("SHA-256", yaz.encode("sifre:" + gizli));
    const anahtar = await crypto.subtle.importKey("raw", ham, "AES-GCM", false, ["decrypt"]);
    const coz = (b) => crypto.subtle.decrypt({ name: "AES-GCM", iv: b.subarray(0, 12) }, anahtar, b.subarray(12));

    let sifreli;
    try { sifreli = await indir("icerik.bin"); }
    catch { return mesaj("İnternete bağlanamadım.", true); }

    let icerik;
    try { icerik = JSON.parse(new TextDecoder().decode(await coz(sifreli))); }
    catch {
      try { if (!linkte) localStorage.removeItem(SAKLA); } catch {}
      return mesaj("Link eksik görünüyor. Sana gelen linkin tamamına dokun ♥");
    }
    try { localStorage.setItem(SAKLA, gizli); } catch {}

    const D = window.DEFTER = icerik.defter;
    const hazir = new Map();
    D.coz = (yol, ilerle) => {
      if (!hazir.has(yol)) {
        const d = icerik.dosyalar[yol];
        const is = (async () => {
          if (!d) throw new Error("dosya yok");
          return URL.createObjectURL(new Blob([await coz(await indir("d/" + d.ad, ilerle))], { type: d.tur }));
        })();
        is.catch(() => hazir.delete(yol)); // sonra yeniden denenebilsin
        hazir.set(yol, is);
      }
      return hazir.get(yol);
    };
    if (D.muzik) D.coz(D.muzik).catch(() => {}); // kilit sorusu okunurken insin

    // "#yil" gibi bağlantılar adresteki anahtarı silmesin
    document.addEventListener("click", (e) => {
      const a = e.target.closest && e.target.closest('a[href^="#"]');
      if (!a) return;
      e.preventDefault();
      const hedef = document.getElementById(a.getAttribute("href").slice(1));
      if (hedef) hedef.scrollIntoView({ behavior: "smooth" });
    });

    const s = document.createElement("script");
    s.src = "app.js";
    s.onerror = () => mesaj("İnternete bağlanamadım.", true);
    document.body.appendChild(s);
  }

  basla().catch(() => mesaj("Bir şey ters gitti.", true));
})();
