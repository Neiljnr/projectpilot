// Use the same rendered pixels in DOCX and the browser's print preview.
export async function renderFigure(code) {
  const {default: mermaid} = await import("mermaid");
  mermaid.initialize({startOnLoad:false, theme:"neutral", securityLevel:"strict",
    htmlLabels:false, flowchart:{htmlLabels:false}, suppressErrorRendering:true});
  const {svg} = await mermaid.render("export" + crypto.randomUUID().replaceAll("-",""), code);
  const root = new DOMParser().parseFromString(svg, "image/svg+xml").documentElement;
  if (root.localName !== "svg" || root.querySelector("foreignObject,script")) throw new Error("Unsupported figure");
  const {width,height} = root.viewBox.baseVal;
  if (!(width > 0 && height > 0)) throw new Error("Missing diagram size");
  const scale = Math.min(510 / width, 660 / height);
  const size = {width:Math.max(1,Math.round(width*scale)),height:Math.max(1,Math.round(height*scale))};
  const canvas = document.createElement("canvas");
  canvas.width = size.width * 3;
  canvas.height = size.height * 3;
  root.setAttribute("width",String(canvas.width));
  root.setAttribute("height",String(canvas.height));
  root.removeAttribute("style");
  const image = new Image();
  image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(root));
  await image.decode();
  const context = canvas.getContext("2d");
  context.fillStyle = "#fff";
  context.fillRect(0,0,canvas.width,canvas.height);
  context.drawImage(image,0,0,canvas.width,canvas.height);
  return {size, png:canvas.toDataURL("image/png")};
}
