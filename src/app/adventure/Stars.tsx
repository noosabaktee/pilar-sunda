/** Up to three stars, e.g. ★★☆, with a spoken label. */
export function Stars({ count }: { count: number }) {
  return <span className="stars" role="img" aria-label={count + ' dari 3 bintang'}>
    {[0, 1, 2].map(i => <i key={i} className={i < count ? 'on' : ''} aria-hidden="true">★</i>)}
  </span>
}
