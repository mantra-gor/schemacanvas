import type { LanguageMetadata, LanguageTranslation } from '../types';

export const bn: LanguageTranslation = {
    translation: {
        top_bar: {
            new_diagram: 'নতুন',
            browse: 'খুলুন',
        },
        menu: {
            actions: {
                new: 'নতুন...',
                browse: 'সমস্ত ডেটাবেস...',
                save: 'সংরক্ষণ করুন',
                import: 'ডাটাবেস আমদানি করুন',
                export_sql: 'SQL রপ্তানি করুন',
                delete_diagram: 'মুছুন',
            },
            edit: {
                edit: 'সম্পাদনা',
                undo: 'পূর্বাবস্থায় ফিরুন',
                redo: 'পুনরায় করুন',
                clear: 'পরিষ্কার করুন',
            },
            view: {
                view: 'দেখুন',
                show_cardinality: 'কার্ডিনালিটি দেখান',
                show_field_attributes: 'ফিল্ড অ্যাট্রিবিউট দেখান',
                zoom_on_scroll: 'স্ক্রলে জুম করুন',
                show_views: 'ডাটাবেস ভিউ',
                theme: 'থিম',
                // TODO: Translate
                show_minimap: 'Show Mini Map',
            },
            help: {
                help: 'সাহায্য',
            },
        },

        delete_diagram_alert: {
            title: 'ডায়াগ্রাম মুছুন',
            description:
                'এই কাজটি পূর্বাবস্থায় ফিরিয়ে আনা যাবে না। এই ডায়াগ্রাম স্থায়ীভাবে মুছে ফেলা হবে।',
            cancel: 'বাতিল করুন',
            delete: 'মুছুন',
        },

        clear_diagram_alert: {
            title: 'ডায়াগ্রাম পরিষ্কার করুন',
            description:
                'এই কাজটি পূর্বাবস্থায় ফিরিয়ে আনা যাবে না। এই ডায়াগ্রামের সমস্ত তথ্য স্থায়ীভাবে মুছে যাবে।',
            cancel: 'বাতিল করুন',
            clear: 'পরিষ্কার করুন',
        },

        reorder_diagram_alert: {
            title: 'স্বয়ংক্রিয় ডায়াগ্রাম সাজান',
            description:
                'এই কাজটি ডায়াগ্রামের সমস্ত টেবিল পুনর্বিন্যাস করবে। আপনি কি চালিয়ে যেতে চান?',
            reorder: 'স্বয়ংক্রিয় সাজান',
            cancel: 'বাতিল করুন',
        },

        copy_to_clipboard_toast: {
            unsupported: {
                title: 'কপি ব্যর্থ হয়েছে',
                description: 'ক্লিপবোর্ড সমর্থিত নয়',
            },
            failed: {
                title: 'কপি ব্যর্থ হয়েছে',
                description: 'কিছু ভুল হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।',
            },
        },

        theme: {
            system: 'সিস্টেম',
            light: 'হালকা',
            dark: 'অন্ধকার',
        },

        last_saved: 'সর্বশেষ সংরক্ষণ',
        loading_diagram: 'ডায়াগ্রাম লোড হচ্ছে...',
        select_all: 'সব নির্বাচন করুন',
        clear: 'পরিষ্কার করুন',
        show_more: 'আরও দেখুন',
        show_less: 'কম দেখুন',
        copy_to_clipboard: 'ক্লিপবোর্ডে অনুলিপি করুন',
        copied: 'অনুলিপি সম্পন্ন!',

        side_panel: {
            tables_section: {
                tables: 'টেবিল',
                add_table: 'টেবিল যোগ করুন',
                add_view: 'ভিউ যোগ করুন',
                collapse: 'সব ভাঁজ করুন',
                all_hidden: 'সব টেবিল লুকানো আছে',
                show_all: 'সব দেখান',

                table: {
                    fields: 'ফিল্ড',
                    nullable: 'নালযোগ্য?',
                    primary_key: 'প্রাথমিক কী',
                    indexes: 'ইনডেক্স',
                    check_constraints: 'চেক সীমাবদ্ধতা',
                    comments: 'মন্তব্য',
                    no_comments: 'কোনো মন্তব্য নেই',
                    add_field: 'ফিল্ড যোগ করুন',
                    add_index: 'ইনডেক্স যোগ করুন',
                    add_check: 'চেক যোগ করুন',
                    index_select_fields: 'ফিল্ড নির্বাচন করুন',
                    no_types_found: 'কোনো ধরন পাওয়া যায়নি',
                    field_name: 'নাম',
                    field_type: 'ধরন',
                    field_actions: {
                        title: 'ফিল্ড কর্ম',
                        unique: 'অদ্বিতীয়',
                        auto_increment: 'স্বয়ংক্রিয় বৃদ্ধি',
                        comments: 'মন্তব্য',
                        no_comments: 'কোনো মন্তব্য নেই',
                        delete_field: 'ফিল্ড মুছুন',
                        // TODO: Translate
                        default_value: 'Default Value',
                        no_default: 'No default',
                        // TODO: Translate
                        character_length: 'Max Length',
                        precision: 'নির্ভুলতা',
                        scale: 'স্কেল',
                    },
                    index_actions: {
                        title: 'ইনডেক্স কর্ম',
                        name: 'নাম',
                        unique: 'অদ্বিতীয়',
                        index_type: 'ইনডেক্স ধরন',
                        delete_index: 'ইনডেক্স মুছুন',
                    },
                    check_constraint_actions: {
                        expression: 'এক্সপ্রেশন',
                        delete: 'সীমাবদ্ধতা মুছুন',
                    },
                    table_actions: {
                        change_schema: 'স্কিমা পরিবর্তন করুন',
                        add_field: 'ফিল্ড যোগ করুন',
                        add_index: 'ইনডেক্স যোগ করুন',
                        duplicate_table: 'টেবিল নকল করুন',
                        delete_table: 'টেবিল মুছুন',
                    },
                },
                empty_state: {
                    title: 'কোনো টেবিল নেই',
                },
            },
            refs_section: {
                add_relationship: 'সম্পর্ক যোগ করুন',
                relationships: 'সম্পর্ক',
                dependencies: 'নির্ভরতাগুলি',
                relationship: {
                    cardinality: 'কার্ডিনালিটি',
                    delete_relationship: 'মুছুন',
                    switch_tables: 'টেবিল বদল করুন',
                },
                dependency: {
                    delete_dependency: 'মুছুন',
                },
                empty_state: {
                    title: 'কোনো সম্পর্ক নেই',
                },
            },

            areas_section: {
                add_area: 'এলাকা যোগ করুন',

                area: {
                    area_actions: {
                        delete_area: 'এলাকা মুছুন',
                    },
                },
                empty_state: {
                    title: 'কোনো এলাকা নেই',
                },
            },

            visuals_section: {
                tabs: {
                    areas: 'এলাকা',
                    notes: 'নোট',
                },
            },

            notes_section: {
                add_note: 'নোট যোগ করুন',
                empty_state: {
                    title: 'কোনো নোট নেই',
                },
                note: {
                    empty_note: 'খালি নোট',
                    note_actions: {
                        edit_content: 'বিষয়বস্তু সম্পাদনা',
                        delete_note: 'নোট মুছুন',
                    },
                },
            },

            custom_types_section: {
                custom_types: 'কাস্টম টাইপ',
                new_type: 'নতুন টাইপ',
                empty_state: {
                    title: 'কোনো কাস্টম টাইপ নেই',
                },
                custom_type: {
                    kind: 'ধরন',
                    enum_values: 'Enum মান',
                    composite_fields: 'ফিল্ড',
                    no_fields: 'কোনো ফিল্ড সংজ্ঞায়িত নেই',
                    no_values: 'কোন enum মান সংজ্ঞায়িত নেই',
                    field_name_placeholder: 'ফিল্ডের নাম',
                    field_type_placeholder: 'টাইপ নির্বাচন করুন',
                    add_field: 'ফিল্ড যোগ করুন',
                    custom_type_actions: {
                        highlight_fields: 'ফিল্ড হাইলাইট করুন',
                        clear_field_highlight: 'হাইলাইট সরান',
                    },
                    delete_custom_type: 'টাইপ মুছুন',
                },
            },
        },

        toolbar: {
            zoom_in: 'জুম ইন',
            zoom_out: 'জুম আউট',
            show_all: 'সব দেখান',
            undo: 'পূর্বাবস্থায় ফিরুন',
            redo: 'পুনরায় করুন',
            reorder_diagram: 'স্বয়ংক্রিয় ডায়াগ্রাম সাজান',
            highlight_overlapping_tables: 'ওভারল্যাপিং টেবিল হাইলাইট করুন',
            custom_type_highlight_tooltip:
                'Highlighting "{{typeName}}" - Click to clear',
        },

        new_diagram_dialog: {
            database_selection: {
                title: 'আপনার ডাটাবেস কী?',
                description:
                    'প্রত্যেক ডাটাবেসের নিজস্ব বৈশিষ্ট্য এবং ক্ষমতা রয়েছে।',
            },

            import_database: {
                title: 'আপনার ডাটাবেস আমদানি করুন',
                database_edition: 'ডাটাবেস সংস্করণ:',
                step_1: 'আপনার ডাটাবেসে এই স্ক্রিপ্ট চালান:',
                step_2: 'স্ক্রিপ্টের ফলাফল এখানে পেস্ট করুন →',
                ssms_instructions: {
                    button_text: 'SSMS নির্দেশনা',
                    title: 'নির্দেশনা',
                    step_1: 'টুলস > অপশন > কোয়েরি ফলাফল > SQL সার্ভারে যান।',
                    step_2: 'যদি আপনি "গ্রিডে ফলাফল" ব্যবহার করেন, তাহলে নন-XML ডেটার জন্য সর্বাধিক চরিত্রগুলি 9999999-এ সেট করুন।',
                },
                status: {
                    ready: 'আমদানির জন্য প্রস্তুত',
                    tables: 'টেবিল: {{number}}',
                    columns: 'কলাম: {{number}}',
                    relationships: 'সম্পর্ক: {{number}}',
                    views: 'ভিউ: {{number}}',
                    warnings: 'সতর্কতা: {{number}}',
                },
                query_problem: {
                    cut_off:
                        'ফলাফলটি অসম্পূর্ণ: এটি মাঝখানে কেটে গেছে। অনেক ডাটাবেস টুল দীর্ঘ মান ছোট করে ফেলে। সেই সীমা বাড়ান অথবা ফলাফলটি একটি ফাইলে সংরক্ষণ করুন, তারপর পুরোটা পেস্ট করুন।',
                    no_tables:
                        'ফলাফলে কোনো টেবিল নেই। আপনি যে ডাটাবেসে সংযুক্ত আছেন কোয়েরিটি সেটিই পড়ে: আপনার টেবিলগুলো যে ডাটাবেসে আছে সেটি বেছে নিয়ে আবার চালান।',
                    is_query:
                        'এটি কোয়েরি, এর ফলাফল নয়। এটি আপনার ডাটাবেসে চালান, তারপর যা ফেরত আসে তা পেস্ট করুন।',
                    other_method:
                        'এটি কোয়েরির ফলাফল নয়। এটি আমদানি করতে "{{method}}" বেছে নিন।',
                    other_database:
                        'এই ফলাফলটি {{found}} থেকে এসেছে, কিন্তু {{expected}} নির্বাচিত আছে। এখানে দেখানো কোয়েরিটি {{expected}}-এ চালান, অথবা {{found}}-এর জন্য একটি নতুন চিত্র তৈরি করুন।',
                    not_a_result:
                        'এটি কোয়েরির ফলাফল নয়। এখানে দেখানো কোয়েরিটি চালান এবং যা ফেরত আসে তার পুরোটা পেস্ট করুন।',
                },
                other_script:
                    'এটি {{found}}-এর স্ক্রিপ্ট বলে মনে হচ্ছে, কিন্তু {{expected}} নির্বাচিত আছে, তাই এর কিছু অংশ ভুলভাবে পড়া হতে পারে। এটি আমদানি করতে {{found}}-এর জন্য একটি নতুন চিত্র তৈরি করুন।',
                open_file: 'ফাইল খুলুন',
                file_too_large:
                    'এই ফাইলটি {{max}} MB-এর চেয়ে বড়। ডেটা ছাড়া ডাটাবেস এক্সপোর্ট করে সেই ফাইলটি খুলুন।',
                import_failed:
                    'আমদানি ব্যর্থ হয়েছে। স্ক্রিপ্টটি পরীক্ষা করে আবার চেষ্টা করুন।',
            },
            select_tables: {
                title: 'আমদানির জন্য টেবিল নির্বাচন করুন',
                limit: 'একবারে সর্বাধিক {{max}}টি আমদানি করা যায়।',
                search: 'নাম দিয়ে খুঁজুন',
                all_tables: 'সব টেবিল: {{number}}',
                all_views: 'সব ভিউ: {{number}}',
                selected: 'নির্বাচিত: {{number}}',
                no_results: '"{{search}}"-এর সাথে কিছুই মেলে না।',
            },
            back: 'ফিরে যান',
            import_from_file: 'ফাইল থেকে আমদানি করুন',
            empty_diagram: 'খালি ডাটাবেস',
            import: 'আমদানি করুন',
        },

        open_diagram_dialog: {
            title: 'ডেটাবেস খুলুন',
            description: 'নিচের তালিকা থেকে একটি চিত্র নির্বাচন করুন।',
            table_columns: {
                name: 'নাম',
                last_modified: 'সর্বশেষ পরিবর্তিত',
                tables_count: 'টেবিল',
            },
            cancel: 'বাতিল করুন',
            open: 'খুলুন',
            new_database: 'নতুন ডেটাবেস',

            diagram_actions: {
                open: 'খুলুন',
                duplicate: 'ডুপ্লিকেট',
                delete: 'মুছুন',
            },
        },

        create_relationship_dialog: {
            title: 'সম্পর্ক তৈরি করুন',
            primary_table: 'প্রাথমিক টেবিল',
            primary_field: 'প্রাথমিক ক্ষেত্র',
            referenced_table: 'রেফারেন্স করা টেবিল',
            referenced_field: 'রেফারেন্স করা ক্ষেত্র',
            primary_table_placeholder: 'টেবিল নির্বাচন করুন',
            primary_field_placeholder: 'ক্ষেত্র নির্বাচন করুন',
            referenced_table_placeholder: 'টেবিল নির্বাচন করুন',
            referenced_field_placeholder: 'ক্ষেত্র নির্বাচন করুন',
            no_tables_found: 'কোন টেবিল পাওয়া যায়নি',
            no_fields_found: 'কোন ক্ষেত্র পাওয়া যায়নি',
            create: 'তৈরি করুন',
            cancel: 'বাতিল করুন',
        },

        import_database_dialog: {
            title: 'বর্তমান চিত্রে আমদানি করুন',
        },

        export_image_dialog: {
            title: 'চিত্র রপ্তানি করুন',
            description: 'রপ্তানির জন্য স্কেল ফ্যাক্টর নির্বাচন করুন:',
            scale_1x: '1x (নিম্ন মান)',
            scale_2x: '2x (সাধারণ মান)',
            scale_4x: '4x (সেরা মান)',
            cancel: 'বাতিল করুন',
            export: 'রপ্তানি করুন',
            // TODO: Translate
            advanced_options: 'Advanced Options',
            pattern: 'Include background pattern',
            pattern_description: 'Add subtle grid pattern to background.',
            transparent: 'Transparent background',
            transparent_description: 'Remove background color from image.',
            large_svg_warning: 'Large diagram: SVG export may take a while.',
        },

        new_table_schema_dialog: {
            title: 'স্কিমা নির্বাচন করুন',
            description:
                'বর্তমানে অনেক স্কিমা প্রদর্শিত হচ্ছে। নতুন টেবিলের জন্য একটি নির্বাচন করুন।',
            cancel: 'বাতিল করুন',
            confirm: 'নিশ্চিত করুন',
        },

        update_table_schema_dialog: {
            title: 'স্কিমা পরিবর্তন করুন',
            description: 'টেবিল "{{tableName}}" এর জন্য স্কিমা আপডেট করুন',
            cancel: 'বাতিল করুন',
            confirm: 'পরিবর্তন করুন',
        },
        create_table_schema_dialog: {
            title: 'নতুন স্কিমা তৈরি করুন',
            description:
                'এখনও কোনো স্কিমা নেই। আপনার টেবিলগুলি সংগঠিত করতে আপনার প্রথম স্কিমা তৈরি করুন।',
            create: 'তৈরি করুন',
            cancel: 'বাতিল করুন',
        },

        import_diagram_dialog: {
            title: 'চিত্র আমদানি করুন',
            description: 'নীচে ডায়াগ্রাম JSON পেস্ট করুন:',
            cancel: 'বাতিল করুন',
            import: 'আমদানি করুন',
            error: {
                title: 'চিত্র আমদানিতে ত্রুটি',
                description:
                    'চিত্রের JSON সঠিক নয়। JSON পরীক্ষা করে আবার চেষ্টা করুন।',
            },
        },
        // TODO: Translate
        import_dbml_dialog: {
            error: {
                description: 'Failed to parse DBML. Please check the syntax.',
            },
        },
        relationship_type: {
            one_to_one: 'এক থেকে এক',
            one_to_many: 'এক থেকে অনেক',
            many_to_one: 'অনেক থেকে এক',
            many_to_many: 'অনেক থেকে অনেক',
        },

        canvas_context_menu: {
            new_table: 'নতুন টেবিল',
            new_view: 'নতুন ভিউ',
            new_relationship: 'নতুন সম্পর্ক',
            // TODO: Translate
            new_area: 'নতুন এলাকা',
            new_note: 'নতুন নোট',
        },

        table_node_context_menu: {
            edit_table: 'টেবিল সম্পাদনা করুন',
            add_relationship: 'Add Relationship', // TODO: Translate
            move_to_area: 'এলাকায় সরান',
            no_area: 'কোনো এলাকা নেই',
        },

        canvas: {
            all_tables_hidden: 'সব টেবিল লুকানো আছে',
            show_all_tables: 'সব দেখান',
        },

        snap_to_grid_tooltip: 'গ্রিডে স্ন্যাপ করুন (অবস্থান {{key}})',

        tool_tips: {
            double_click_to_edit: 'সম্পাদনা করতে ডাবল-ক্লিক করুন',
        },

        language_select: {
            change_language: 'ভাষা পরিবর্তন করুন',
        },

        on: 'চালু',
        off: 'বন্ধ',
    },
};

export const bnMetadata: LanguageMetadata = {
    name: 'Bengali',
    nativeName: 'বাংলা',
    code: 'bn',
};
