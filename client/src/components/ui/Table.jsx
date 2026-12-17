/**
 * Accessible semantic data table with horizontal keyboard scrolling.
 * Props: caption (screen-reader table title), columns ([{ key, header, className, render }]),
 * data (array), rowKey (string | (row) => string), rowClassName ((row) => string).
 */
const Table = ({
  caption,
  columns = [],
  data = [],
  rowKey = '_id',
  rowClassName,
}) => {
  const getKey = (row, idx) =>
    typeof rowKey === 'function' ? rowKey(row, idx) : row[rowKey] ?? idx;

  return (
    <div
      tabIndex={0}
      role="region"
      aria-label={caption || 'Data table'}
      className="overflow-x-auto"
    >
      <table className="w-full text-left border-collapse">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="bg-surface-muted border-b border-border">
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={`px-4 py-3 text-xs font-semibold uppercase tracking-wider text-ink-muted ${
                  col.headerClassName || ''
                }`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border text-sm">
          {data.map((row, idx) => (
            <tr
              key={getKey(row, idx)}
              className={
                typeof rowClassName === 'function'
                  ? rowClassName(row)
                  : 'bg-surface-card text-ink'
              }
            >
              {columns.map((col, colIdx) => {
                const content = col.render ? col.render(row) : row[col.key];
                if (colIdx === 0 && col.rowHeader !== false) {
                  return (
                    <th
                      key={col.key}
                      scope="row"
                      className={`px-4 py-3.5 font-semibold ${col.className || ''}`}
                    >
                      {content}
                    </th>
                  );
                }
                return (
                  <td key={col.key} className={`px-4 py-3.5 ${col.className || ''}`}>
                    {content}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default Table;
