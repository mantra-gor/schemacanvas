import type { LanguageMetadata, LanguageTranslation } from '../types';

export const ne: LanguageTranslation = {
    translation: {
        top_bar: {
            new_diagram: 'नयाँ',
            browse: 'खोल्नुहोस्',
        },
        menu: {
            actions: {
                new: 'नयाँ...',
                browse: 'सबै डाटाबेसहरू...',
                save: 'सुरक्षित गर्नुहोस्',
                import: 'डाटाबेस आयात गर्नुहोस्',
                export_sql: 'SQL निर्यात गर्नुहोस्',
                delete_diagram: 'हटाउनुहोस्',
            },
            edit: {
                edit: 'सम्पादन',
                undo: 'पूर्ववत',
                redo: 'पुनः गर्नुहोस्',
                clear: 'स्पष्ट',
            },
            view: {
                view: 'हेर्नुहोस्',
                show_cardinality: 'कार्डिन्यालिटी देखाउनुहोस्',
                show_field_attributes: 'फिल्ड विशेषताहरू देखाउनुहोस्',
                zoom_on_scroll: 'स्क्रोलमा जुम गर्नुहोस्',
                show_views: 'डाटाबेस भ्यूहरू',
                theme: 'थिम',
                // TODO: Translate
                show_minimap: 'Show Mini Map',
            },
            help: {
                help: 'मद्दत',
            },
        },

        delete_diagram_alert: {
            title: 'डायाग्राम हटाउनुहोस्',
            description:
                'यो कार्य पूर्ववत गर्न सकिँदैन। यो डायाग्राम स्थायी रूपमा हटाउनेछ।',
            cancel: 'रद्द गर्नुहोस्',
            delete: 'हटाउनुहोस्',
        },

        clear_diagram_alert: {
            title: 'डायाग्राम स्पष्ट गर्नुहोस्',
            description:
                'यो कार्य पूर्ववत गर्न सकिँदैन। यो डायाग्राम स्थायी रूपमा हटाउनेछ।',
            cancel: 'रद्द गर्नुहोस्',
            clear: 'स्पष्ट गर्नुहोस्',
        },

        reorder_diagram_alert: {
            title: 'डायाग्राम स्वचालित मिलाउनुहोस्',
            description:
                'यो कार्य पूर्ववत गर्न सकिँदैन। यो डायाग्राम स्थायी रूपमा हटाउनेछ।',
            reorder: 'स्वचालित मिलाउनुहोस्',
            cancel: 'रद्द गर्नुहोस्',
        },

        copy_to_clipboard_toast: {
            unsupported: {
                title: 'प्रतिलिपि असफल',
                description: 'क्लिपबोर्ड समर्थित छैन',
            },
            failed: {
                title: 'प्रतिलिपि असफल',
                description: 'केही गडबड भयो। कृपया फेरि प्रयास गर्नुहोस्।',
            },
        },

        theme: {
            system: 'सिस्टम',
            light: 'लाइट',
            dark: 'डार्क',
        },

        last_saved: 'अन्तिम सुरक्षित',
        loading_diagram: 'डायाग्राम लोड हुँदैछ...',
        select_all: 'सबै चयन गर्नुहोस्',
        clear: 'स्पष्ट',
        show_more: 'थप देखाउनुहोस्',
        show_less: 'कम देखाउनुहोस्',
        copy_to_clipboard: 'क्लिपबोर्डमा प्रतिलिपि गर्नुहोस्',
        copied: 'प्रतिलिपि गरियो!',

        side_panel: {
            tables_section: {
                tables: 'तालिकाहरू',
                add_table: 'तालिका थप्नुहोस्',
                add_view: 'भ्यू थप्नुहोस्',
                collapse: 'सबै लुकाउनुहोस्',
                all_hidden: 'सबै तालिकाहरू लुकेका छन्',
                show_all: 'सबै देखाउनुहोस्',

                table: {
                    fields: 'क्षेत्रहरू',
                    nullable: 'नलेबल?',
                    primary_key: 'प्राथमिक कुंजी',
                    indexes: 'सूचकहरू',
                    check_constraints: 'जाँच प्रतिबन्धहरू',
                    comments: 'टिप्पणीहरू',
                    no_comments: 'कुनै टिप्पणीहरू छैनन्',
                    add_field: 'क्षेत्र थप्नुहोस्',
                    add_index: 'सूचक थप्नुहोस्',
                    add_check: 'जाँच थप्नुहोस्',
                    index_select_fields: 'क्षेत्रहरू चयन गर्नुहोस्',
                    no_types_found: 'कुनै प्रकारहरू फेला परेनन्',
                    field_name: 'नाम',
                    field_type: 'प्रकार',
                    field_actions: {
                        title: 'क्षेत्र विशेषताहरू',
                        unique: 'अनन्य',
                        auto_increment: 'स्वचालित वृद्धि',
                        comments: 'टिप्पणीहरू',
                        no_comments: 'कुनै टिप्पणीहरू छैनन्',
                        delete_field: 'क्षेत्र हटाउनुहोस्',
                        // TODO: Translate
                        default_value: 'Default Value',
                        no_default: 'No default',
                        // TODO: Translate
                        character_length: 'Max Length',
                        precision: 'परिशुद्धता',
                        scale: 'स्केल',
                    },
                    index_actions: {
                        title: 'सूचक विशेषताहरू',
                        name: 'नाम',
                        unique: 'अनन्य',
                        index_type: 'इन्डेक्स प्रकार',
                        delete_index: 'सूचक हटाउनुहोस्',
                    },
                    check_constraint_actions: {
                        expression: 'अभिव्यक्ति',
                        delete: 'प्रतिबन्ध हटाउनुहोस्',
                    },
                    table_actions: {
                        change_schema: 'स्कीम परिवर्तन गर्नुहोस्',
                        add_field: 'क्षेत्र थप्नुहोस्',
                        add_index: 'सूचक थप्नुहोस्',
                        duplicate_table: 'तालिकाको नक्कली रुप बनाउनुहोस',
                        delete_table: 'तालिका हटाउनुहोस्',
                    },
                },
                empty_state: {
                    title: 'कुनै तालिकाहरू छैनन्',
                },
            },
            refs_section: {
                add_relationship: 'सम्बन्ध थप्नुहोस्',
                relationships: 'सम्बन्धहरू',
                dependencies: 'डिपेन्डेन्सीहरू',
                relationship: {
                    cardinality: 'कार्डिन्यालिटी',
                    delete_relationship: 'हटाउनुहोस्',
                    switch_tables: 'तालिकाहरू साट्नुहोस्',
                },
                dependency: {
                    delete_dependency: 'हटाउनुहोस्',
                },
                empty_state: {
                    title: 'कुनै सम्बन्धहरू छैनन्',
                },
            },

            areas_section: {
                add_area: 'क्षेत्र थप्नुहोस्',

                area: {
                    area_actions: {
                        delete_area: 'क्षेत्र मेट्नुहोस्',
                    },
                },
                empty_state: {
                    title: 'कुनै क्षेत्र छैन',
                },
            },

            visuals_section: {
                tabs: {
                    areas: 'क्षेत्रहरू',
                    notes: 'टिप्पणीहरू',
                },
            },

            notes_section: {
                add_note: 'टिप्पणी थप्नुहोस्',
                empty_state: {
                    title: 'कुनै टिप्पणी छैन',
                },
                note: {
                    empty_note: 'खाली टिप्पणी',
                    note_actions: {
                        edit_content: 'सामग्री सम्पादन गर्नुहोस्',
                        delete_note: 'टिप्पणी मेटाउनुहोस्',
                    },
                },
            },

            custom_types_section: {
                custom_types: 'कस्टम प्रकारहरू',
                new_type: 'नयाँ प्रकार',
                empty_state: {
                    title: 'कुनै कस्टम प्रकार छैन',
                },
                custom_type: {
                    kind: 'प्रकार',
                    enum_values: 'Enum मानहरू',
                    composite_fields: 'फिल्डहरू',
                    no_fields: 'कुनै फिल्ड परिभाषित छैन',
                    no_values: 'कुनै enum मानहरू परिभाषित छैनन्',
                    field_name_placeholder: 'फिल्डको नाम',
                    field_type_placeholder: 'प्रकार छान्नुहोस्',
                    add_field: 'फिल्ड थप्नुहोस्',
                    custom_type_actions: {
                        highlight_fields: 'फिल्डहरू हाइलाइट गर्नुहोस्',
                        clear_field_highlight: 'हाइलाइट हटाउनुहोस्',
                    },
                    delete_custom_type: 'प्रकार मेट्नुहोस्',
                },
            },
        },

        toolbar: {
            zoom_in: 'जुम इन',
            zoom_out: 'जुम आउट',
            show_all: 'सबै देखाउनुहोस्',
            undo: 'पूर्ववत',
            redo: 'पुनः गर्नुहोस्',
            reorder_diagram: 'डायाग्राम स्वचालित मिलाउनुहोस्',
            custom_type_highlight_tooltip:
                'Highlighting "{{typeName}}" - Click to clear',
            highlight_overlapping_tables:
                'अतिरिक्त तालिकाहरू हाइलाइट गर्नुहोस्',
        },

        new_diagram_dialog: {
            database_selection: {
                title: 'तपाईंको डाटाबेस के हो?',
                description:
                    'प्रत्येक डाटाबेसलाई आफ्नो विशेषता र क्षमताहरू छन्।',
            },

            import_database: {
                title: 'तपाईंको डाटाबेस आयात गर्नुहोस्',
                database_edition: 'डाटाबेस संस्करण:',
                step_1: 'तपाईंको डाटाबेसमा यो स्क्रिप्ट चलाउनुहोस्:',
                step_2: 'यो स्क्रिप्ट परिणाम यहाँ पेस्ट गर्नुहोस् →',
                ssms_instructions: {
                    button_text: 'SSMS निर्देशन',
                    title: 'निर्देशन',
                    step_1: 'टुल्स > विकल्प > क्वेरी परिणाम > SQL सर्भरमा जानुहोस्।',
                    step_2: 'तपाईं "नतिजा ग्रिड" प्रयोग गरिरहेको छ भने, गैर-XML डाटाका लागि अधिकतम वर्णहरू प्राप्त गर्नका लागि परिणामहरू परिवर्तन गर्नुहोस् (९९९९९९९ मा सेट गर्नुहोस्)।',
                },
                status: {
                    ready: 'आयातका लागि तयार',
                    tables: 'टेबलहरू: {{number}}',
                    columns: 'स्तम्भहरू: {{number}}',
                    relationships: 'सम्बन्धहरू: {{number}}',
                    views: 'भ्यूहरू: {{number}}',
                    warnings: 'चेतावनीहरू: {{number}}',
                },
                query_problem: {
                    cut_off:
                        'नतिजा अपूर्ण छ: यो बीचमै काटिएको छ। धेरै डाटाबेस उपकरणले लामा मानहरू छोट्याउँछन्। त्यो सीमा बढाउनुहोस् वा नतिजा फाइलमा बचत गर्नुहोस्, अनि पूरै टाँस्नुहोस्।',
                    no_tables:
                        'नतिजामा कुनै टेबल छैन। क्वेरीले तपाईं जडान हुनुभएको डाटाबेस पढ्छ: आफ्ना टेबल भएको डाटाबेस छान्नुहोस् र फेरि चलाउनुहोस्।',
                    is_query:
                        'यो क्वेरी हो, यसको नतिजा होइन। यसलाई आफ्नो डाटाबेसमा चलाउनुहोस्, अनि जे आउँछ त्यो टाँस्नुहोस्।',
                    other_method:
                        'यो क्वेरीको नतिजा होइन। आयात गर्न "{{method}}" छान्नुहोस्।',
                    other_database:
                        'यो नतिजा {{found}} को हो, तर {{expected}} छानिएको छ। यहाँ देखाइएको क्वेरी {{expected}} मा चलाउनुहोस्, वा {{found}} का लागि नयाँ डायाग्राम बनाउनुहोस्।',
                    not_a_result:
                        'यो क्वेरीको नतिजा होइन। यहाँ देखाइएको क्वेरी चलाउनुहोस् र आएको सबै टाँस्नुहोस्।',
                },
                other_script:
                    'यो {{found}} को स्क्रिप्ट जस्तो देखिन्छ, तर {{expected}} छानिएको छ, त्यसैले यसका केही भाग गलत पढिन सक्छन्। यसलाई आयात गर्न {{found}} का लागि नयाँ डायाग्राम बनाउनुहोस्।',
                open_file: 'फाइल खोल्नुहोस्',
                file_too_large:
                    'यो फाइल {{max}} MB भन्दा ठूलो छ। डाटा बिना डाटाबेस निर्यात गर्नुहोस् र त्यो फाइल खोल्नुहोस्।',
                import_failed:
                    'आयात असफल भयो। स्क्रिप्ट जाँच्नुहोस् र फेरि प्रयास गर्नुहोस्।',
            },
            select_tables: {
                title: 'आयात गर्ने टेबलहरू छान्नुहोस्',
                limit: 'एक पटकमा बढीमा {{max}} आयात गर्न सकिन्छ।',
                search: 'नामबाट खोज्नुहोस्',
                all_tables: 'सबै टेबल: {{number}}',
                all_views: 'सबै भ्यू: {{number}}',
                selected: 'छानिएको: {{number}}',
                no_results: '"{{search}}" सँग केही मिल्दैन।',
            },
            import_from_file: 'फाइलबाट आयात गर्नुहोस्',
            back: 'फर्क',
            empty_diagram: 'खाली डाटाबेस',
            import: 'आयात गर्नुहोस्',
        },

        open_diagram_dialog: {
            title: 'डाटाबेस खोल्नुहोस्',
            description:
                'तलको सूचीबाट खोल्नका लागि एक डायाग्राम चयन गर्नुहोस्।',
            table_columns: {
                name: 'नाम',
                last_modified: 'अन्तिम परिवर्तन',
                tables_count: 'तालिकाहरू',
            },
            cancel: 'रद्द गर्नुहोस्',
            open: 'खोल्नुहोस्',
            new_database: 'नयाँ डाटाबेस',

            diagram_actions: {
                open: 'खोल्नुहोस्',
                duplicate: 'डुप्लिकेट',
                delete: 'मेटाउनुहोस्',
            },
        },

        create_relationship_dialog: {
            title: 'सम्बन्ध बनाउनुहोस्',
            primary_table: 'मुख्य तालिका',
            primary_field: 'मुख्य क्षेत्र',
            referenced_table: 'संदर्भित तालिका',
            referenced_field: 'संदर्भित क्षेत्र',
            primary_table_placeholder: 'तालिका चयन गर्नुहोस्',
            primary_field_placeholder: 'क्षेत्र चयन गर्नुहोस्',
            referenced_table_placeholder: 'तालिका चयन गर्नुहोस्',
            referenced_field_placeholder: 'क्षेत्र चयन गर्नुहोस्',
            no_tables_found: 'कुनै तालिकाहरू फेला परेनन्',
            no_fields_found: 'कुनै क्षेत्रहरू फेला परेनन्',
            create: 'बनाउनुहोस्',
            cancel: 'रद्द गर्नुहोस्',
        },

        import_database_dialog: {
            title: 'डाटाबेस आयात गर्नुहोस्',
        },

        export_image_dialog: {
            title: 'इमेज निर्यात गर्नुहोस्',
            description: 'निर्यात गर्नका लागि गणना कारक छान्नुहोस्:',
            scale_1x: '१x (कम गुणस्तर)',
            scale_2x: '२x (सामान्य गुणस्तर)',
            scale_4x: '४x (उत्तम गुणस्तर)',
            cancel: 'रद्द गर्नुहोस्',
            export: 'निर्यात गर्नुहोस्',
            // TODO: Translate
            advanced_options: 'Advanced Options',
            pattern: 'Include background pattern',
            pattern_description: 'Add subtle grid pattern to background.',
            transparent: 'Transparent background',
            transparent_description: 'Remove background color from image.',
            large_svg_warning: 'Large diagram: SVG export may take a while.',
        },

        new_table_schema_dialog: {
            title: 'स्कीम चयन गर्नुहोस्',
            description:
                'विभिन्न स्कीमहरू वर्तमानमा देखाइएको छन्। नयाँ तालिकाका लागि एक चयन गर्नुहोस्।',
            cancel: 'रद्द गर्नुहोस्',
            confirm: 'पुष्टि गर्नुहोस्',
        },

        update_table_schema_dialog: {
            title: 'स्कीम परिवर्तन गर्नुहोस्',
            description: 'तालिका "{{tableName}}" स्कीम अपडेट गर्नुहोस्',
            cancel: 'रद्द गर्नुहोस्',
            confirm: 'परिवर्तन गर्नुहोस्',
        },

        create_table_schema_dialog: {
            title: 'नयाँ स्कीम सिर्जना गर्नुहोस्',
            description:
                'अहिलेसम्म कुनै स्कीम अस्तित्वमा छैन। आफ्ना तालिकाहरू व्यवस्थित गर्न आफ्नो पहिलो स्कीम सिर्जना गर्नुहोस्।',
            create: 'सिर्जना गर्नुहोस्',
            cancel: 'रद्द गर्नुहोस्',
        },

        import_diagram_dialog: {
            title: 'डायाग्राम आयात गर्नुहोस्',
            description: 'डायाग्राम JSON डेटा पेस्ट गर्नुहोस:',
            cancel: 'रद्द गर्नुहोस्',
            import: 'आयात गर्नुहोस्',
            error: {
                title: 'डायाग्राम आयात गर्दा समस्या आयो',
                description:
                    'डायाग्रामको JSON अमान्य छ। JSON जाँच्नुहोस् र फेरि प्रयास गर्नुहोस्।',
            },
        },
        // TODO: Translate
        import_dbml_dialog: {
            error: {
                description: 'Failed to parse DBML. Please check the syntax.',
            },
        },

        relationship_type: {
            one_to_one: 'एक देखि एक',
            one_to_many: 'एक देखि धेरै',
            many_to_one: 'धेरै देखि एक',
            many_to_many: 'धेरै देखि धेरै',
        },

        canvas_context_menu: {
            new_table: 'नयाँ तालिका',
            new_view: 'नयाँ भ्यू',
            new_relationship: 'नयाँ सम्बन्ध',
            // TODO: Translate
            new_area: 'नयाँ क्षेत्र',
            new_note: 'नयाँ नोट',
        },

        table_node_context_menu: {
            edit_table: 'तालिका सम्पादन गर्नुहोस्',
            add_relationship: 'Add Relationship', // TODO: Translate
            move_to_area: 'क्षेत्रमा सार्नुहोस्',
            no_area: 'कुनै क्षेत्र छैन',
        },

        canvas: {
            all_tables_hidden: 'सबै तालिकाहरू लुकेका छन्',
            show_all_tables: 'सबै देखाउनुहोस्',
        },

        snap_to_grid_tooltip: 'ग्रिडमा स्न्याप गर्नुहोस् ({{key}} थिच्नुहोस)',

        tool_tips: {
            double_click_to_edit: 'सम्पादन गर्नका लागि डबल क्लिक गर्नुहोस्',
        },

        language_select: {
            change_language: 'भाषा परिवर्तन गर्नुहोस्',
        },

        on: 'सक्रिय',
        off: 'निष्क्रिय',
    },
};

export const neMetadata: LanguageMetadata = {
    name: 'Nepali',
    nativeName: 'नेपाली',
    code: 'ne',
};
