export interface SkeletonProps {
  width?: string | number;
  height?: string | number;
  lines?: number;
}

function toCssSize(value: string | number | undefined): string | undefined {
  if (value === undefined) return undefined;
  return typeof value === "number" ? `${value}px` : value;
}

export function Skeleton({ width, height, lines = 1 }: SkeletonProps) {
  const count = Math.max(1, lines);
  const barHeight = toCssSize(height);

  return (
    <div className="ui-skeleton" style={{ width: toCssSize(width) }}>
      <span className="ui-sr-only">Loading</span>
      {Array.from({ length: count }, (_, index) => (
        <span
          key={index}
          className="ui-skeleton__bar"
          aria-hidden="true"
          style={{
            height: barHeight,
            width: count > 1 && index === count - 1 ? "62%" : undefined,
          }}
        />
      ))}
    </div>
  );
}

export default Skeleton;
