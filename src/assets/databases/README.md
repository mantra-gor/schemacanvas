# Database logos

These logos are trademarks of their owners. SchemaCanvas shows them only to say which database is meant; it is not connected with or endorsed by these companies and projects.

| File                                                                                                           | Source, checked 24 December 2026                                                                                        | Terms                                             |
| -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| `clickhouse.svg`, `mysql.svg`, `oracle.svg`, `postgresql.svg`, `snowflake.svg`, `sql-server.svg`, `sqlite.svg` | [Devicon](https://github.com/devicons/devicon)                                                                          | Drawing: MIT, see below. Logo: rules of the owner |
| `mariadb.svg`                                                                                                  | [MariaDB logos](https://mariadb.com/about-us/logos), without the name                                                   | Rules of the owner                                |
| `bigquery.svg`                                                                                                 | [Google Cloud icons](https://cloud.google.com/icons)                                                                    | Rules of the owner                                |
| `cockroachdb.svg`                                                                                              | [Cockroach Labs](https://www.cockroachlabs.com/), the sign from the logo of the website, in the colours of its tab icon | Rules of the owner                                |

## Before you publish the app

Several owners limit who may show their logo:

- [Oracle](https://www.oracle.com/legal/logos/) (Oracle, MySQL): in general only with a licence or permission.
- [ClickHouse](https://clickhouse.com/legal/trademark-policy): the name may be used to describe a relation to the software, the logo only after asking.
- [PostgreSQL](https://www.postgresql.org/about/policies/trademarks/): the elephant unchanged, with ® where practicable, and not together with other logos.
- [Snowflake](https://www.snowflake.com/brand-guidelines/): the snowflake with ®.

The rules of the others were not found or not read in full.

To change a logo, replace the file. To show a neutral icon instead, set its entry in `src/components/database-icon/database-icon.tsx` to `undefined`. The tile behind it is `--color-database` in `src/globals.css`.

## Devicon licence

```text
The MIT License (MIT)

Copyright (c) 2015 konpa

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
the Software, and to permit persons to whom the Software is furnished to do so,
subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS
FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

```
