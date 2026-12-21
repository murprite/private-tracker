import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader"
import wasm from "zxing-wasm/reader/zxing_reader.wasm?url"

prepareZXingModule({ overrides: { locateFile: () => wasm } })

export async function decode(input: ImageData | File) {
  const [result] = await readBarcodes(input, {
    maxNumberOfSymbols: 1,
    textMode: "Plain",
  })
  if (!result) return ""
  const value = result.text.trim()
  // GS1 element 01 identifies the product independently of serial and batch fields.
  const gtin =
    result.symbologyIdentifier === "]d2"
      ? /^01(\d{14})/.exec(value)?.[1]
      : undefined
  return gtin ?? value
}
