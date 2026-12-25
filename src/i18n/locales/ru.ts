import type { LanguageMetadata, LanguageTranslation } from '../types';

export const ru: LanguageTranslation = {
    translation: {
        top_bar: {
            new_diagram: 'Новая',
            browse: 'Открыть',
        },
        menu: {
            actions: {
                new: 'Новая...',
                browse: 'Все базы данных...',
                save: 'Сохранить',
                import: 'Импортировать базу данных',
                export_sql: 'Экспорт SQL',
                delete_diagram: 'Удалить',
            },
            edit: {
                edit: 'Изменение',
                undo: 'Отменить',
                redo: 'Вернуть',
                clear: 'Очистить',
            },
            view: {
                view: 'Вид',
                show_cardinality: 'Показать виды связи',
                show_field_attributes: 'Показать атрибуты поля',
                zoom_on_scroll: 'Увеличение при прокрутке',
                show_views: 'Представления базы данных',
                theme: 'Тема',
                show_minimap: 'Показать мини-карту',
            },
            help: {
                help: 'Помощь',
            },
        },

        delete_diagram_alert: {
            title: 'Удалить диаграмму',
            description:
                'Это действие нельзя отменить. Это навсегда удалит диаграмму.',
            cancel: 'Отменить',
            delete: 'Удалить',
        },

        clear_diagram_alert: {
            title: 'Очистить диаграмму',
            description:
                'Это действие нельзя отменить. Это навсегда удалит все данные в диаграмме.',
            cancel: 'Отменить',
            clear: 'Очистить',
        },

        reorder_diagram_alert: {
            title: 'Автоматическая расстановка диаграммы',
            description:
                'Это действие переставит все таблицы на диаграмме. Хотите продолжить?',
            reorder: 'Автоматическая расстановка',
            cancel: 'Отменить',
        },

        copy_to_clipboard_toast: {
            unsupported: {
                title: 'Ошибка копирования',
                description: 'Буфер обмена не поддерживается',
            },
            failed: {
                title: 'Ошибка копирования',
                description:
                    'Что-то пошло не так. Пожалуйста, попробуйте еще раз.',
            },
        },

        theme: {
            system: 'Системная',
            light: 'Светлая',
            dark: 'Темная',
        },

        last_saved: 'Последнее сохранение',
        loading_diagram: 'Загрузка диаграммы...',
        select_all: 'Выбрать все',
        clear: 'Очистить',
        show_more: 'Показать больше',
        show_less: 'Показать меньше',

        side_panel: {
            tables_section: {
                tables: 'Таблицы',
                add_table: 'Добавить таблицу',
                add_view: 'Добавить представление',
                collapse: 'Свернуть все',
                all_hidden: 'Все таблицы скрыты',
                show_all: 'Показать все',

                table: {
                    fields: 'Поля',
                    nullable: 'Может быть NULL?',
                    primary_key: 'Первичный ключ',
                    indexes: 'Индексы',
                    check_constraints: 'Проверочные ограничения',
                    comments: 'Комментарии',
                    no_comments: 'Нет комментария',
                    add_field: 'Добавить поле',
                    add_index: 'Добавить индекс',
                    add_check: 'Добавить проверку',
                    index_select_fields: 'Выберите поля',
                    no_types_found: 'Типы не найдены',
                    field_name: 'Имя',
                    field_type: 'Тип',
                    field_actions: {
                        title: 'Атрибуты поля',
                        unique: 'Уникальный',
                        auto_increment: 'Автоинкремент',
                        comments: 'Комментарии',
                        no_comments: 'Нет комментария',
                        delete_field: 'Удалить поле',
                        // TODO: Translate
                        default_value: 'Default Value',
                        no_default: 'No default',
                        character_length: 'Макс. длина',
                        precision: 'Точность',
                        scale: 'Масштаб',
                    },
                    index_actions: {
                        title: 'Атрибуты индекса',
                        name: 'Имя',
                        unique: 'Уникальный',
                        index_type: 'Тип индекса',
                        delete_index: 'Удалить индекс',
                    },
                    check_constraint_actions: {
                        expression: 'Выражение',
                        delete: 'Удалить ограничение',
                    },
                    table_actions: {
                        change_schema: 'Изменить схему',
                        add_field: 'Добавить поле',
                        add_index: 'Добавить индекс',
                        duplicate_table: 'Создать копию',
                        delete_table: 'Удалить таблицу',
                    },
                },
                empty_state: {
                    title: 'Нет таблиц',
                },
            },
            refs_section: {
                add_relationship: 'Добавить отношение',
                relationships: 'Отношения',
                dependencies: 'Зависимости',
                relationship: {
                    cardinality: 'Тип множественной связи',
                    delete_relationship: 'Удалить',
                    switch_tables: 'Поменять таблицы',
                },
                dependency: {
                    delete_dependency: 'Удалить',
                },
                empty_state: {
                    title: 'Нет отношений',
                },
            },

            areas_section: {
                add_area: 'Добавить область',

                area: {
                    area_actions: {
                        delete_area: 'Удалить область',
                    },
                },
                empty_state: {
                    title: 'Нет областей',
                },
            },

            visuals_section: {
                tabs: {
                    areas: 'Области',
                    notes: 'Заметки',
                },
            },

            notes_section: {
                add_note: 'Добавить Заметку',
                empty_state: {
                    title: 'Нет Заметок',
                },
                note: {
                    empty_note: 'Пустая заметка',
                    note_actions: {
                        edit_content: 'Редактировать Содержимое',
                        delete_note: 'Удалить Заметку',
                    },
                },
            },

            custom_types_section: {
                custom_types: 'Пользовательские типы',
                new_type: 'Новый тип',
                empty_state: {
                    title: 'Нет пользовательских типов',
                },
                custom_type: {
                    kind: 'Вид',
                    enum_values: 'Значения перечисления',
                    composite_fields: 'Поля',
                    no_fields: 'Поля не определены',
                    no_values: 'Значения перечисления не определены',
                    field_name_placeholder: 'Имя поля',
                    field_type_placeholder: 'Выберите тип',
                    add_field: 'Добавить поле',
                    custom_type_actions: {
                        highlight_fields: 'Выделить поля',
                        clear_field_highlight: 'Снять выделение',
                    },
                    delete_custom_type: 'Удалить тип',
                },
            },
        },

        toolbar: {
            zoom_in: 'Увеличить масштаб',
            zoom_out: 'Уменьшить масштаб',
            show_all: 'Показать все',
            undo: 'Отменить',
            redo: 'Вернуть',
            reorder_diagram: 'Автоматическая расстановка диаграммы',
            custom_type_highlight_tooltip:
                'Highlighting "{{typeName}}" - Click to clear',
            highlight_overlapping_tables: 'Выделение перекрывающихся таблиц',
        },

        new_diagram_dialog: {
            database_selection: {
                title: 'Какова ваша база данных?',
                description:
                    'Каждая база данных имеет свои уникальные функции и возможности.',
            },

            import_database: {
                title: 'Импортируйте свою базу данных',
                database_edition: 'Версия базы данных:',
                step_1: 'Запустите этот скрипт в своей базе данных:',
                step_2: 'Вставьте вывод скрипта сюда →',
                ssms_instructions: {
                    button_text: 'SSMS Инструкции',
                    title: 'Инструкции',
                    step_1: 'Откройте в меню пункты Инструменты > Параметры > Результаты запроса > SQL Сервер.',
                    step_2: 'Если вы используете "Результат в сетке," измените Максимальное количество извлекаемых символов для данных, отличных от XML (установите на 9999999).',
                },
                status: {
                    ready: 'Готово к импорту',
                    tables: 'Таблицы: {{number}}',
                    columns: 'Столбцы: {{number}}',
                    relationships: 'Отношения: {{number}}',
                    views: 'Представления: {{number}}',
                    warnings: 'Предупреждения: {{number}}',
                },
                query_problem: {
                    cut_off:
                        'Результат неполный: он обрывается на середине. Многие инструменты для баз данных сокращают длинные значения. Увеличьте этот предел или сохраните результат в файл, а затем вставьте его целиком.',
                    no_tables:
                        'В результате нет таблиц. Запрос читает базу данных, к которой вы подключены: выберите ту, где находятся ваши таблицы, и запустите его снова.',
                    is_query:
                        'Это сам запрос, а не его результат. Запустите его в своей базе данных и вставьте то, что он вернёт.',
                    other_method:
                        'Это не результат запроса. Чтобы импортировать этот текст, выберите "{{method}}".',
                    other_database:
                        'Этот результат получен из {{found}}, но выбрана {{expected}}. Запустите показанный здесь запрос в {{expected}} или создайте новую диаграмму для {{found}}.',
                    not_a_result:
                        'Это не результат запроса. Запустите показанный здесь запрос и вставьте всё, что он вернёт.',
                },
                other_script:
                    'Похоже, это скрипт для {{found}}, но выбрана {{expected}}, поэтому его части могут быть прочитаны неверно. Чтобы импортировать его, создайте новую диаграмму для {{found}}.',
                open_file: 'Открыть файл',
                file_too_large:
                    'Этот файл больше {{max}} МБ. Экспортируйте базу данных без данных и откройте полученный файл.',
                import_failed:
                    'Импорт не удался. Проверьте скрипт и попробуйте снова.',
            },
            select_tables: {
                title: 'Выберите таблицы для импорта',
                limit: 'За один раз можно импортировать не более {{max}}.',
                search: 'Поиск по названию',
                all_tables: 'Все таблицы: {{number}}',
                all_views: 'Все представления: {{number}}',
                selected: 'Выбрано: {{number}}',
                no_results: 'Ничего не найдено по запросу "{{search}}".',
            },
            back: 'Назад',
            import_from_file: 'Импортировать из файла',
            empty_diagram: 'Пустая база данных',
            import: 'Импорт',
        },

        open_diagram_dialog: {
            title: 'Открыть базу данных',
            description:
                'Выберите диаграмму, которую нужно открыть, из списка ниже.',
            table_columns: {
                name: 'Имя',
                last_modified: 'Последнее изменение',
                tables_count: 'Таблицы',
            },
            cancel: 'Отмена',
            open: 'Открыть',
            new_database: 'Новая база данных',

            diagram_actions: {
                open: 'Открыть',
                duplicate: 'Дублировать',
                delete: 'Удалить',
            },
        },

        create_relationship_dialog: {
            title: 'Создать отношениe',
            primary_table: 'Основная таблица',
            primary_field: 'Основное поле',
            referenced_table: 'Ссылается на таблицу',
            referenced_field: 'Ссылается на поле',
            primary_table_placeholder: 'Выберите таблицу',
            primary_field_placeholder: 'Выберите поле',
            referenced_table_placeholder: 'Выберите таблицу',
            referenced_field_placeholder: 'Выберите поле',
            no_tables_found: 'Таблицы не найдены',
            no_fields_found: 'Поля не найдены',
            create: 'Создать',
            cancel: 'Отменить',
        },

        import_database_dialog: {
            title: 'Импорт в текущую диаграмму',
        },

        export_image_dialog: {
            title: 'Экспортировать изображение',
            description: 'Выберите детализацию изображения при экспорте:',
            scale_1x: '1x (Низкое качество)',
            scale_2x: '2x (Обычное качество)',
            scale_4x: '4x (Лучшее качество)',
            cancel: 'Отменить',
            export: 'Экспортировать',
            // TODO: Translate
            advanced_options: 'Advanced Options',
            pattern: 'Include background pattern',
            pattern_description: 'Add subtle grid pattern to background.',
            transparent: 'Transparent background',
            transparent_description: 'Remove background color from image.',
            large_svg_warning: 'Large diagram: SVG export may take a while.',
        },

        new_table_schema_dialog: {
            title: 'Выбрать схему',
            description:
                'В настоящее время отображается несколько схем. Выберите одну для новой таблицы.',
            cancel: 'Отменить',
            confirm: 'Подтвердить',
        },

        update_table_schema_dialog: {
            title: 'Изменить схему',
            description: 'Обновить таблицу "{{tableName}}" схема',
            cancel: 'Отменить',
            confirm: 'Изменить',
        },

        create_table_schema_dialog: {
            title: 'Создать новую схему',
            description:
                'Схемы еще не существуют. Создайте вашу первую схему, чтобы организовать таблицы.',
            create: 'Создать',
            cancel: 'Отменить',
        },

        import_diagram_dialog: {
            title: 'Импорт кода диаграммы',
            description: 'Вставьте JSON код диаграммы ниже:',
            cancel: 'Отменить',
            import: 'Импортировать',
            error: {
                title: 'Ошибка при импорте диаграммы',
                description:
                    'JSON диаграммы некорректен. Проверьте JSON и попробуйте снова.',
            },
        },
        import_dbml_dialog: {
            error: {
                description:
                    'Ошибка парсинга DBML. Пожалуйста проверьте синтаксис.',
            },
        },
        relationship_type: {
            one_to_one: 'Один к одному',
            one_to_many: 'Один ко многим',
            many_to_one: 'Многие к одному',
            many_to_many: 'Многие ко многим',
        },

        canvas_context_menu: {
            new_table: 'Создать таблицу',
            new_view: 'Новое представление',
            new_relationship: 'Создать отношение',
            new_area: 'Новая область',
            new_note: 'Новая Заметка',
        },

        table_node_context_menu: {
            edit_table: 'Изменить таблицу',
            add_relationship: 'Добавить связь',
            move_to_area: 'Переместить в область',
            no_area: 'Без области',
        },

        canvas: {
            all_tables_hidden: 'Все таблицы скрыты',
            show_all_tables: 'Показать все',
        },

        copy_to_clipboard: 'Скопировать в буфер обмена',
        copied: 'Скопировано!',
        snap_to_grid_tooltip: 'Выравнивание по сетке (Удерживайте {{key}})',
        tool_tips: {
            double_click_to_edit: 'Кликните дважды, чтобы изменить',
        },

        language_select: {
            change_language: 'Сменить язык',
        },

        on: 'Вкл',
        off: 'Выкл',
    },
};

export const ruMetadata: LanguageMetadata = {
    name: 'Russian',
    nativeName: 'Русский',
    code: 'ru',
};
