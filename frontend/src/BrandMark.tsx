/** Фирменное текстовое обозначение портала «Своё Село» от Россельхозбанка. */
export function BrandMark() {
  return (
    <a
      className="svoe-selo-brand"
      href="https://svoe-selo.ru/"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Своё Село от Россельхозбанка — внешний сайт"
    >
      <span>
        <span className="svoe-selo-wordmark">
          <strong>Своё</strong>
          <span>Село</span>
        </span>
        <small>от Россельхозбанка</small>
      </span>
    </a>
  );
}
