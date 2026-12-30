import markup from "./parcel-loader.html?raw"

/** The animated parcel. Its styles are in every page already: vite-loader.ts puts parcel-loader.css into index.html. */
export function ParcelLoader() {
  return (
    <div role="status" className="pl-wait">
      <div aria-hidden dangerouslySetInnerHTML={{ __html: markup }} />
      <span className="sr-only">Loading</span>
    </div>
  )
}
