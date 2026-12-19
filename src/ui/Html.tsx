/**
 * Trusted HTML made by legacy view helpers (portraits). The wrapper uses display: contents so
 * the inner element sits in the parent's flex/grid layout as it did in legacy markup.
 */
export function Html({ html }: { html: string }) {
  return <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: html }} />;
}
