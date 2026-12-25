import type { LanguageMetadata, LanguageTranslation } from '../types';

export const uk: LanguageTranslation = {
    translation: {
        top_bar: {
            new_diagram: 'Нова',
            browse: 'Відкрити',
        },
        menu: {
            actions: {
                new: 'Нова...',
                browse: 'Усі бази даних...',
                save: 'Зберегти',
                import: 'Імпорт бази даних',
                export_sql: 'Експорт SQL',
                delete_diagram: 'Видалити',
            },
            edit: {
                edit: 'Редагувати',
                undo: 'Скасувати',
                redo: 'Повторити',
                clear: 'Очистити',
            },
            view: {
                view: 'Перегляд',
                show_cardinality: 'Показати кардинальність',
                show_field_attributes: 'Показати атрибути полів',
                zoom_on_scroll: 'Масштабувати прокручуванням',
                show_views: 'Представлення бази даних',
                theme: 'Тема',
                show_minimap: 'Показати мінімапу',
            },
            help: {
                help: 'Довідка',
            },
        },

        delete_diagram_alert: {
            title: 'Видалити діаграму',
            description:
                'Цю дію не можна скасувати. Це призведе до остаточного видалення діаграми.',
            cancel: 'Скасувати',
            delete: 'Видалити',
        },

        clear_diagram_alert: {
            title: 'Очистити діаграму',
            description:
                'Цю дію не можна скасувати. Це назавжди видалить усі дані на діаграмі.',
            cancel: 'Скасувати',
            clear: 'Очистити',
        },

        reorder_diagram_alert: {
            title: 'Автоматичне розміщення діаграми',
            description:
                'Ця дія перевпорядкує всі таблиці на діаграмі. Хочете продовжити?',
            reorder: 'Автоматичне розміщення',
            cancel: 'Скасувати',
        },

        copy_to_clipboard_toast: {
            unsupported: {
                title: 'Помилка копіювання',
                description: 'Буфер обміну не підтримується',
            },
            failed: {
                title: 'Помилка копіювання',
                description: 'Щось пішло не так. Будь ласка, спробуйте ще раз.',
            },
        },

        theme: {
            system: 'Системна',
            light: 'Світла',
            dark: 'Темна',
        },

        last_saved: 'Востаннє збережено',
        loading_diagram: 'Завантаження діаграми…',
        select_all: 'Вибрати усі',
        clear: 'Очистити',
        show_more: 'Показати більше',
        show_less: 'Показати менше',
        copy_to_clipboard: 'Копіювати в буфер обміну',
        copied: 'Скопійовано!',

        side_panel: {
            tables_section: {
                tables: 'Таблиці',
                add_table: 'Додати таблицю',
                add_view: 'Додати представлення',
                collapse: 'Згорнути все',
                all_hidden: 'Всі таблиці приховані',
                show_all: 'Показати все',

                table: {
                    fields: 'Поля',
                    nullable: 'Може бути Null?',
                    primary_key: 'Первинний ключ',
                    indexes: 'Індекси',
                    check_constraints: 'Перевірочні обмеження',
                    comments: 'Коментарі',
                    no_comments: 'Немає коментарів',
                    add_field: 'Додати поле',
                    add_index: 'Додати індекс',
                    add_check: 'Додати перевірку',
                    index_select_fields: 'Виберіть поля',
                    no_types_found: 'Типи не знайдено',
                    field_name: 'Назва поля',
                    field_type: 'Тип',
                    field_actions: {
                        title: 'Атрибути полів',
                        unique: 'Унікальне',
                        auto_increment: 'Автоінкремент',
                        comments: 'Коментарі',
                        no_comments: 'Немає коментарів',
                        delete_field: 'Видалити поле',
                        // TODO: Translate
                        default_value: 'Default Value',
                        no_default: 'No default',
                        // TODO: Translate
                        character_length: 'Max Length',
                        precision: 'Точність',
                        scale: 'Масштаб',
                    },
                    index_actions: {
                        title: 'Атрибути індексу',
                        name: 'Назва індекса',
                        unique: 'Унікальний',
                        index_type: 'Тип індексу',
                        delete_index: 'Видалити індекс',
                    },
                    check_constraint_actions: {
                        expression: 'Вираз',
                        delete: 'Видалити обмеження',
                    },
                    table_actions: {
                        change_schema: 'Змінити схему',
                        add_field: 'Додати поле',
                        add_index: 'Додати індекс',
                        duplicate_table: 'Дублювати таблицю',
                        delete_table: 'Видалити таблицю',
                    },
                },
                empty_state: {
                    title: 'Без таблиць',
                },
            },
            refs_section: {
                add_relationship: 'Додати звʼязок',
                relationships: 'Звʼязки',
                dependencies: 'Залежності',
                relationship: {
                    cardinality: 'Звʼязок',
                    delete_relationship: 'Видалити',
                    switch_tables: 'Поміняти таблиці',
                },
                dependency: {
                    delete_dependency: 'Видалити',
                },
                empty_state: {
                    title: 'Жодних зв’язків',
                },
            },

            areas_section: {
                add_area: 'Додати область',

                area: {
                    area_actions: {
                        delete_area: 'Видалити область',
                    },
                },
                empty_state: {
                    title: 'Немає областей',
                },
            },

            visuals_section: {
                tabs: {
                    areas: 'Області',
                    notes: 'Нотатки',
                },
            },

            notes_section: {
                add_note: 'Додати Нотатку',
                empty_state: {
                    title: 'Немає Нотаток',
                },
                note: {
                    empty_note: 'Порожня нотатка',
                    note_actions: {
                        edit_content: 'Редагувати Вміст',
                        delete_note: 'Видалити Нотатку',
                    },
                },
            },

            custom_types_section: {
                custom_types: 'Користувацькі типи',
                new_type: 'Новий тип',
                empty_state: {
                    title: 'Немає користувацьких типів',
                },
                custom_type: {
                    kind: 'Вид',
                    enum_values: 'Значення переліку',
                    composite_fields: 'Поля',
                    no_fields: 'Поля не визначені',
                    no_values: 'Значення переліку не визначені',
                    field_name_placeholder: 'Назва поля',
                    field_type_placeholder: 'Виберіть тип',
                    add_field: 'Додати поле',
                    custom_type_actions: {
                        highlight_fields: 'Виділити поля',
                        clear_field_highlight: 'Зняти виділення',
                    },
                    delete_custom_type: 'Видалити тип',
                },
            },
        },

        toolbar: {
            zoom_in: 'Збільшити',
            zoom_out: 'Зменшити',
            show_all: 'Показати все',
            undo: 'Скасувати',
            redo: 'Повторити',
            reorder_diagram: 'Автоматичне розміщення діаграми',
            custom_type_highlight_tooltip:
                'Highlighting "{{typeName}}" - Click to clear',
            highlight_overlapping_tables: 'Показати таблиці, що перекриваються',
        },

        new_diagram_dialog: {
            database_selection: {
                title: 'Яка у вас база даних?',
                description:
                    'Кожна база даних має свої унікальні особливості та можливості.',
            },

            import_database: {
                title: 'Імпортуйте вашу базу даних',
                database_edition: 'Варіант бази даних:',
                step_1: 'Запустіть цей сценарій у своїй базі даних:',
                step_2: 'Вставте сюди результат сценарію →',
                ssms_instructions: {
                    button_text: 'SSMS Інструкції',
                    title: 'Інструкції',
                    step_1: 'Перейдіть до Інструменти > Опції > Результати запиту > SQL Сервер.',
                    step_2: 'Якщо ви використовуєте «Results to Grid», змініть максимальну кількість символів, отриманих для даних, що не є XML (встановіть на 9999999).',
                },
                status: {
                    ready: 'Готово до імпорту',
                    tables: 'Таблиці: {{number}}',
                    columns: 'Стовпці: {{number}}',
                    relationships: 'Звʼязки: {{number}}',
                    views: 'Представлення: {{number}}',
                    warnings: 'Попередження: {{number}}',
                },
                query_problem: {
                    cut_off:
                        'Результат неповний: він обривається посередині. Багато інструментів для баз даних скорочують довгі значення. Збільште це обмеження або збережіть результат у файл, а потім вставте його повністю.',
                    no_tables:
                        'У результаті немає таблиць. Запит читає базу даних, до якої ви підключені: виберіть ту, де є ваші таблиці, і запустіть його знову.',
                    is_query:
                        'Це сам запит, а не його результат. Запустіть його у своїй базі даних і вставте те, що він поверне.',
                    other_method:
                        'Це не результат запиту. Щоб імпортувати цей текст, виберіть "{{method}}".',
                    other_database:
                        'Цей результат отримано з {{found}}, але вибрано {{expected}}. Запустіть показаний тут запит у {{expected}} або створіть нову діаграму для {{found}}.',
                    not_a_result:
                        'Це не результат запиту. Запустіть показаний тут запит і вставте все, що він поверне.',
                },
                other_script:
                    'Схоже, це сценарій для {{found}}, але вибрано {{expected}}, тому його частини можуть бути прочитані неправильно. Щоб імпортувати його, створіть нову діаграму для {{found}}.',
                open_file: 'Відкрити файл',
                file_too_large:
                    'Цей файл більший за {{max}} МБ. Експортуйте базу даних без даних і відкрийте отриманий файл.',
                import_failed:
                    'Імпорт не вдався. Перевірте сценарій і спробуйте ще раз.',
            },
            select_tables: {
                title: 'Виберіть таблиці для імпорту',
                limit: 'За один раз можна імпортувати щонайбільше {{max}}.',
                search: 'Пошук за назвою',
                all_tables: 'Усі таблиці: {{number}}',
                all_views: 'Усі представлення: {{number}}',
                selected: 'Вибрано: {{number}}',
                no_results: 'Нічого не відповідає "{{search}}".',
            },
            back: 'Назад',
            import_from_file: 'Імпортувати з файлу',
            empty_diagram: 'Порожня база даних',
            import: 'Імпорт',
        },

        open_diagram_dialog: {
            title: 'Відкрити базу даних',
            description:
                'Виберіть діаграму, яку потрібно відкрити, зі списку нижче.',
            table_columns: {
                name: 'Назва',
                last_modified: 'Востаннє змінено',
                tables_count: 'Таблиці',
            },
            cancel: 'Скасувати',
            open: 'Відкрити',
            new_database: 'Нова база даних',

            diagram_actions: {
                open: 'Відкрити',
                duplicate: 'Дублювати',
                delete: 'Видалити',
            },
        },

        create_relationship_dialog: {
            title: 'Створити звʼязок',
            primary_table: 'Первинна таблиця',
            primary_field: 'Первинне поле',
            referenced_table: 'Звʼязана таблиця',
            referenced_field: 'Повʼязане поле',
            primary_table_placeholder: 'Виберіть таблицю',
            primary_field_placeholder: 'Виберіть поле',
            referenced_table_placeholder: 'Виберіть таблицю',
            referenced_field_placeholder: 'Виберіть поле',
            no_tables_found: 'Таблиці не знайдено',
            no_fields_found: 'Поля не знайдено',
            create: 'Створити',
            cancel: 'Скасувати',
        },

        import_database_dialog: {
            title: 'Імпорт до поточної діаграми',
        },

        export_image_dialog: {
            title: 'Експорт зображення',
            description: 'Виберіть коефіцієнт масштабування для експорту:',
            scale_1x: '1x (Низька якість)',
            scale_2x: '2x (Звичайна якість)',
            scale_4x: '4x (Найкраща якість)',
            cancel: 'Скасувати',
            export: 'Експортувати',
            // TODO: Translate
            advanced_options: 'Advanced Options',
            pattern: 'Include background pattern',
            pattern_description: 'Add subtle grid pattern to background.',
            transparent: 'Transparent background',
            transparent_description: 'Remove background color from image.',
            large_svg_warning: 'Large diagram: SVG export may take a while.',
        },

        new_table_schema_dialog: {
            title: 'Виберіть Схему',
            description:
                'Наразі показується кілька схем. Виберіть одну для нової таблиці.',
            cancel: 'Скасувати',
            confirm: 'Підтвердити',
        },

        update_table_schema_dialog: {
            title: 'Змінити схему',
            description: 'Оновити схему таблиці "{{tableName}}"',
            cancel: 'Скасувати',
            confirm: 'Змінити',
        },

        create_table_schema_dialog: {
            title: 'Створити нову схему',
            description:
                'Поки що не існує жодної схеми. Створіть свою першу схему, щоб організувати ваші таблиці.',
            create: 'Створити',
            cancel: 'Скасувати',
        },

        import_diagram_dialog: {
            title: 'Імпорт Діаграми',
            description: 'Вставте JSON діаграми нижче:',
            cancel: 'Скасувати',
            import: 'Імпортувати',
            error: {
                title: 'Помилка імпорту діаграми',
                description:
                    'JSON діаграми некоректний. Перевірте JSON і спробуйте ще раз.',
            },
        },
        // TODO: Translate
        import_dbml_dialog: {
            error: {
                description: 'Failed to parse DBML. Please check the syntax.',
            },
        },
        relationship_type: {
            one_to_one: 'Один до Одного',
            one_to_many: 'Один до Багатьох',
            many_to_one: 'Багато до Одного',
            many_to_many: 'Багато до Багатьох',
        },

        canvas_context_menu: {
            new_table: 'Нова таблиця',
            new_view: 'Нове представлення',
            new_relationship: 'Новий звʼязок',
            // TODO: Translate
            new_area: 'Нова область',
            new_note: 'Нова Нотатка',
        },

        table_node_context_menu: {
            edit_table: 'Редагувати таблицю',
            add_relationship: 'Add Relationship', // TODO: Translate
            move_to_area: 'Перемістити в область',
            no_area: 'Без області',
        },

        canvas: {
            all_tables_hidden: 'Всі таблиці приховані',
            show_all_tables: 'Показати все',
        },

        snap_to_grid_tooltip: 'Вирівнювати за сіткою (Отримуйте {{key}})',

        tool_tips: {
            double_click_to_edit: 'Подвійне клацання для редагування',
        },

        language_select: {
            change_language: 'Мова',
        },

        on: 'Увімк',
        off: 'Вимк',
    },
};

export const ukMetadata: LanguageMetadata = {
    name: 'Ukrainian',
    nativeName: 'Українська',
    code: 'uk',
};
