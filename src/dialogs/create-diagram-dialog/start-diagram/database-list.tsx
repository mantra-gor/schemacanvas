import React, { useId } from 'react';
import { Check } from 'lucide-react';
import { DatabaseIcon } from '@/components/database-icon/database-icon';
import { databaseTypeToLabelMap } from '@/lib/databases';
import {
    databaseEditionToLabelMap,
    databaseTypeToEditionMap,
} from '@/lib/domain/database-edition';
import { DatabaseType } from '@/lib/domain/database-type';

const DATABASE_TYPES: DatabaseType[] = [
    DatabaseType.POSTGRESQL,
    DatabaseType.MYSQL,
    DatabaseType.MARIADB,
    DatabaseType.SQL_SERVER,
    DatabaseType.SQLITE,
    DatabaseType.ORACLE,
    DatabaseType.COCKROACHDB,
    DatabaseType.CLICKHOUSE,
    DatabaseType.SNOWFLAKE,
    DatabaseType.BIGQUERY,
];

export interface DatabaseListProps {
    databaseType: DatabaseType;
    onChange: (databaseType: DatabaseType) => void;
    onDoubleClick: () => void;
    'aria-labelledby': string;
}

export const DatabaseList: React.FC<DatabaseListProps> = ({
    databaseType,
    onChange,
    onDoubleClick,
    'aria-labelledby': labelledBy,
}) => {
    const id = useId();

    return (
        <div
            role="radiogroup"
            aria-labelledby={labelledBy}
            className="grid gap-0.5 max-md:grid-cols-2 max-md:gap-1.5"
        >
            {DATABASE_TYPES.map((type) => {
                const label = databaseTypeToLabelMap[type];
                const editions = databaseTypeToEditionMap[type]
                    .map((edition) => databaseEditionToLabelMap[edition])
                    .join(', ');

                return (
                    <label
                        key={type}
                        onDoubleClick={onDoubleClick}
                        className="group relative flex h-11 min-w-0 items-center gap-3 rounded-lg px-2.5 transition-colors select-none hover:bg-accent has-checked:bg-selected has-checked:text-selected-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring max-md:gap-2.5 max-md:border max-md:bg-card max-md:has-checked:border-ring"
                    >
                        <input
                            type="radio"
                            name={id}
                            value={type}
                            checked={type === databaseType}
                            onChange={() => onChange(type)}
                            aria-label={label}
                            aria-describedby={
                                editions ? `${id}-${type}` : undefined
                            }
                            className="absolute inset-0 cursor-pointer appearance-none outline-hidden"
                        />
                        <DatabaseIcon databaseType={type} size="md" />
                        <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">
                                {label}
                            </span>
                            {editions ? (
                                <span
                                    id={`${id}-${type}`}
                                    className="block truncate text-xs text-muted-foreground group-has-checked:text-selected-foreground/80"
                                >
                                    {editions}
                                </span>
                            ) : null}
                        </span>
                        <Check className="size-4 shrink-0 opacity-0 group-has-checked:opacity-100 max-md:hidden" />
                    </label>
                );
            })}
        </div>
    );
};
