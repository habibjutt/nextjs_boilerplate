type JsonLdProps = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: Record<string, any> | Record<string, any>[];
};

// "<" is escaped so user-controlled text (e.g. a blog title containing </script>) cannot close the tag
const toSafeJson = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");

export const JsonLd = ({ data }: JsonLdProps) => (
  <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: toSafeJson(data) }} />
);
