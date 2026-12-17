import Card from './Card.jsx';
import Table from './Table.jsx';

/**
 * Responsive data table: renders semantic Table on md+ screens and cards on mobile.
 * Props: caption, columns, data, rowKey, rowClassName, renderMobileCard ((row) => ReactNode).
 */
const ResponsiveTable = ({
  caption,
  columns,
  data = [],
  rowKey = '_id',
  rowClassName,
  renderMobileCard,
}) => {
  const getKey = (row, idx) =>
    typeof rowKey === 'function' ? rowKey(row, idx) : row[rowKey] ?? idx;

  return (
    <>
      <Card padding="none" className="hidden md:block overflow-hidden">
        <Table
          caption={caption}
          columns={columns}
          data={data}
          rowKey={rowKey}
          rowClassName={rowClassName}
        />
      </Card>

      <ul className="md:hidden space-y-3">
        {data.map((row, idx) => (
          <li key={getKey(row, idx)}>
            {renderMobileCard ? (
              renderMobileCard(row)
            ) : (
              <Card padding="sm" className="space-y-2 text-sm">
                {columns.map((col) => (
                  <div key={col.key} className="flex justify-between gap-3">
                    <span className="font-semibold text-ink-muted">{col.header}</span>
                    <span className="text-right text-ink">
                      {col.render ? col.render(row) : row[col.key]}
                    </span>
                  </div>
                ))}
              </Card>
            )}
          </li>
        ))}
      </ul>
    </>
  );
};

export default ResponsiveTable;
