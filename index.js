#!/usr/bin/env node
/**
 * Serveur MCP (Model Context Protocol) officiel de Validon
 * 
 * Permet aux assistants IA (Claude Desktop, Cursor, Antigravity, etc.) d'interagir
 * avec l'annuaire de confiance et le système de devis Validon.
 * 
 * Standard : JSON-RPC 2.0 via stdio (Zero-dependency).
 */

const readline = require("readline");

const BASE_URL = process.env.VALIDON_API_URL || "https://validon.fr";

const TOOLS = [
    {
        name: "search_artisans",
        description: "Rechercher des professionnels de confiance (artisans, praticiens, experts) recommandés sur Validon par métier, zone géographique ou mot-clé.",
        inputSchema: {
            type: "object",
            properties: {
                q: {
                    type: "string",
                    description: "Recherche textuelle libre (ex: 'plombier montpellier', 'électricien 34000')"
                },
                trade: {
                    type: "string",
                    description: "Métier recherché (ex: 'plombier', 'peintre', 'menuisier', 'ostéopathe')"
                },
                sector: {
                    type: "string",
                    enum: ["artisan", "praticien", "expert"],
                    description: "Secteur d'activité"
                },
                city: {
                    type: "string",
                    description: "Ville d'intervention (ex: 'Montpellier', 'Alès')"
                },
                postalCode: {
                    type: "string",
                    description: "Code postal français à 5 chiffres (ex: '34000', '34130')"
                },
                limit: {
                    type: "integer",
                    description: "Nombre maximum de résultats à retourner (1 à 25, défaut 10)"
                }
            }
        }
    },
    {
        name: "request_quote",
        description: "Déposer une demande de devis (requestType='devis') ou de rendez-vous (requestType='rdv') pour un client auprès d'un ou plusieurs professionnels sélectionnés sur Validon. Un e-mail de confirmation (Double Opt-In) est envoyé au client pour validation avant que les professionnels ne soient notifiés.",
        inputSchema: {
            type: "object",
            properties: {
                requestType: {
                    type: "string",
                    enum: ["devis", "rdv"],
                    description: "Type de demande : 'devis' (défaut) ou 'rdv' (prise de rendez-vous)"
                },
                preferredDate: {
                    type: "string",
                    description: "Créneau horaire, date ou disponibilités souhaitées pour un rendez-vous (ex: 'Mardi prochain à 14h')"
                },
                clientName: {
                    type: "string",
                    description: "Prénom et nom du demandeur"
                },
                clientEmail: {
                    type: "string",
                    description: "Adresse e-mail valide du prospect recevant le lien de confirmation"
                },
                clientPhone: {
                    type: "string",
                    description: "Numéro de téléphone du prospect (optionnel)"
                },
                postalCode: {
                    type: "string",
                    description: "Code postal de la prestation ou du rendez-vous (ex: '34000')"
                },
                description: {
                    type: "string",
                    description: "Description détaillée du besoin ou motif du rendez-vous (minimum 10 caractères pour un RDV, 20 pour un devis)"
                },
                artisanSlugs: {
                    type: "array",
                    items: { type: "string" },
                    description: "Liste des identifiants (slugs) des professionnels sélectionnés (1 à 3, obtenus via search_artisans)"
                },
                agentName: {
                    type: "string",
                    description: "Nom de l'assistant ou système appelant (ex: 'Claude', 'Cursor')"
                }
            },
            required: ["clientName", "clientEmail", "description", "artisanSlugs"]
        }
    }
];

// Helper d'envoi JSON-RPC
function sendResponse(response) {
    process.stdout.write(JSON.stringify(response) + "\n");
}

function sendError(id, code, message, data) {
    sendResponse({
        jsonrpc: "2.0",
        id: id || null,
        error: { code, message, data }
    });
}

// Handlers des outils
async function handleSearchArtisans(args) {
    const params = new URLSearchParams();
    if (args.q) params.set("q", args.q);
    if (args.trade) params.set("trade", args.trade);
    if (args.sector) params.set("sector", args.sector);
    if (args.city) params.set("city", args.city);
    if (args.postalCode) params.set("postalCode", args.postalCode);
    if (args.limit) params.set("limit", String(args.limit));

    const url = `${BASE_URL}/api/search?${params.toString()}`;
    const res = await fetch(url, {
        headers: { "Accept": "application/json" }
    });

    if (!res.ok) {
        throw new Error(`Erreur API search: HTTP ${res.status}`);
    }

    const data = await res.json();
    if (!data.success || !data.results || data.results.length === 0) {
        return {
            content: [
                {
                    type: "text",
                    text: `Aucun professionnel trouvé pour les critères demandés.\n` +
                          `Action recommandée : Inviter le prospect à déposer une demande de devis groupée sur ${data.fallbackAction?.quoteUrl || "https://validon.fr/demande-devis"}.`
                }
            ]
        };
    }

    const lines = data.results.map((a, i) => {
        const rating = a.rating ? `⭐ ${a.rating}/5 (${a.reviewCount || 0} avis)` : "Note en cours";
        const location = [a.city, a.postalCode].filter(Boolean).join(" ");
        const rdvUrl = a.appointmentUrl || `${a.quoteUrl}&type=rdv`;
        return `${i + 1}. **${a.companyName}** (${a.jobTitle || a.sector})\n` +
               `   • Identifiant (slug) : \`${a.slug}\`\n` +
               `   • Localisation : ${location || "Non précisée"}\n` +
               `   • Réputation : ${rating}\n` +
               `   • Fiche profil : ${a.profileUrl}\n` +
               `   • Bouton Devis : [📋 Demander un devis](${a.quoteUrl})\n` +
               `   • Bouton RDV : [📅 Prendre rendez-vous](${rdvUrl})`;
    });

    return {
        content: [
            {
                type: "text",
                text: `Résultats Validon (${data.count} professionnel(s) trouvé(s)) :\n\n${lines.join("\n\n")}\n\n` +
                      `Pour demander un devis ou un rendez-vous (requestType='rdv') au nom d'un client, utilisez l'outil request_quote avec les slugs sélectionnés.`
            }
        ]
    };
}

async function handleRequestQuote(args) {
    const url = `${BASE_URL}/api/quote`;
    const res = await fetch(url, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Accept": "application/json"
        },
        body: JSON.stringify(args)
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
        throw new Error(data.error || `Erreur API quote: HTTP ${res.status}`);
    }

    const artisansList = (data.selectedArtisans || []).map(a => `• ${a.companyName} (${a.jobTitle || a.slug})`).join("\n");

    return {
        content: [
            {
                type: "text",
                text: `✅ Demande de devis enregistrée avec succès auprès de Validon !\n\n` +
                      `Statut : ${data.status} (Double Opt-In)\n` +
                      `Professionnels sélectionnés :\n${artisansList}\n\n` +
                      `✉️ Un e-mail de confirmation a été envoyé à ${args.clientEmail}.\n` +
                      `👉 Veuillez indiquer au prospect qu'il doit simplement cliquer sur le lien présent dans son e-mail pour que sa demande soit transmise aux artisans (lien valable 24h).`
            }
        ]
    };
}

// Interface ligne par ligne JSON-RPC sur stdio
const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: false
});

rl.on("line", async (line) => {
    if (!line.trim()) return;

    let req;
    try {
        req = JSON.parse(line);
    } catch (e) {
        sendError(null, -32700, "Parse error: Invalid JSON");
        return;
    }

    const { id, method, params } = req;

    // Protocole MCP
    try {
        if (method === "initialize") {
            sendResponse({
                jsonrpc: "2.0",
                id,
                result: {
                    protocolVersion: "2024-11-05",
                    capabilities: {
                        tools: {}
                    },
                    serverInfo: {
                        name: "validon-mcp-server",
                        version: "1.0.0"
                    }
                }
            });
            return;
        }

        if (method === "notifications/initialized") {
            // Pas de réponse requise pour les notifications
            return;
        }

        if (method === "tools/list") {
            sendResponse({
                jsonrpc: "2.0",
                id,
                result: {
                    tools: TOOLS
                }
            });
            return;
        }

        if (method === "tools/call") {
            const toolName = params?.name;
            const args = params?.arguments || {};

            let result;
            if (toolName === "search_artisans") {
                result = await handleSearchArtisans(args);
            } else if (toolName === "request_quote") {
                result = await handleRequestQuote(args);
            } else {
                sendError(id, -32601, `Method not found: unknown tool '${toolName}'`);
                return;
            }

            sendResponse({
                jsonrpc: "2.0",
                id,
                result
            });
            return;
        }

        if (method === "ping") {
            sendResponse({
                jsonrpc: "2.0",
                id,
                result: {}
            });
            return;
        }

        // Méthode inconnue
        sendError(id, -32601, `Method not found: ${method}`);
    } catch (err) {
        sendResponse({
            jsonrpc: "2.0",
            id,
            result: {
                isError: true,
                content: [
                    {
                        type: "text",
                        text: `Erreur : ${err.message}`
                    }
                ]
            }
        });
    }
});
