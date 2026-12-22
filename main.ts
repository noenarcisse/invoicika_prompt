import { Browser, chromium } from "playwright";
import { expect } from "playwright/test";
import { parseArgs } from "node:util";
import { spawn } from "node:child_process";
import "dotenv/config";

import { isRole } from "@/models/Role";

// faut lancer .\Devin.exe --remote-debugging-port=9222 pour ouvrir le port a intercept

//todo : passer le port en var externe dans le .env

async function connect(): Promise<Browser> {
    //bug le retry se relance en boucle si y'a une instance deja ouvert sans l'acces au port
    const DEVIN_PATH = process.env.DEVIN_PATH;
    if (!DEVIN_PATH) throw new Error("Devin path is not set");

    let retries = 5;

    while (retries > 0) {
        try {
            return await chromium.connectOverCDP(
                "http://127.0.0.1:9222",
                { timeout: 3_000 },
            );
        } catch (error) {
            spawn(
                DEVIN_PATH,
                ["--remote-debugging-port=9222"],
                { detached: true },
            );

            await new Promise((r) => setTimeout(r, 1_000));
            retries--;
        }
    }
    throw new Error("Couldn't start and connect to devin");
}

(async () => {
    const { values, positionals } = parseArgs({
        args: process.argv.slice(2),
        options: {
            role: { type: "string", short: "r", default: "qa" },
            jira: { type: "string", short: "j" },
            testcase: { type: "string", short: "t" },
        },
        // allowPositionals: true,
    });

    console.log(values);
    // console.log(positionals);

    if (!isRole(values.role)) throw new Error("ERRUR : Role non reconnu.");

    const role = values.role;
    const jira = values.jira ?? null;
    const tc = values.testcase ?? null;

    let prompt = "";

    if (role === "dev") {
        prompt += "You work with the role DEV\n";
        if (tc) {
            prompt += `read the test case ${tc.toUpperCase()} in SquashTM \n`;
            prompt +=
                `you work on a branch named dev/${tc.toUpperCase()}-feature-name in your worktree. This branch is based on the branch 'develop'\n`;
        }

        if (jira) {
            prompt +=
                `read the item on JIRA IN-${jira}\n you need to work on a fix for it as a developer. you only work on a dedicated branch for this fix\n you commit with proper Conventional commit and you push on your branch.`;
            prompt +=
                `you work on a branch named dev/IN-${jira}-feature-name in your worktree. This branch is based on the branch 'develop'\n`;
        }
    } else {
        prompt += "You work with the role QA Tester\n";
        prompt += "You work on your branch test-qa-devin in your worktree\n";
        if (tc) {
            prompt += `Read the test case ${tc.toUpperCase()} in SquashTM\n`;
        }
        if (jira) {
            prompt += `Read the item on JIRA ${jira}\n`;
        }
        prompt +=
            "When working on the implementation of tests, you mark your work with a //devin comment right before the function you've written. If you should create a full file, you mark it with a '//devin' comment at the top.`";
    }

    const browser = await connect();
    const page = browser.contexts()[0].pages()[0];

    // await page.pause();

    const agentTab = page.getByRole("button", {
        name: "Close Devin panel",
    });
    try {
        await expect(agentTab).toBeVisible({ timeout: 5_000 });
    } catch {
        await page.getByRole("button", { name: "Toggle Agent Sidebar" })
            .click();
    }

    await page.getByRole("button", { name: "New Tab" }).first().click();

    const promptBox = page.getByRole("textbox", { name: "Prompt" });

    await promptBox.fill(
        prompt,
    );
    // j'vais pas activer ca pour l'instant, j'ai la flemme mais faut que je puisse preciser des details eventuels avant d'envoyer
    // await promptBox.press("Enter");

    await browser.close();
})();
