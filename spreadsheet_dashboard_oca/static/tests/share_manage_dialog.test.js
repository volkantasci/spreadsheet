import {
    assignDialogTestEnv,
    contains,
    getMockEnv,
    mountWithCleanup,
    onRpc,
    patchWithCleanup,
} from "@web/../tests/web_test_helpers";
import {describe, expect, test} from "@odoo/hoot";

import {ShareLinkCopyButton} from "@spreadsheet_dashboard_oca/bundle/share_manage/share_link_copy_button.esm";
import {ShareManageDialog} from "@spreadsheet_dashboard_oca/bundle/share_manage/share_manage_dialog.esm";
import {browser} from "@web/core/browser/browser";
import {defineMailModels} from "@mail/../tests/mail_test_helpers";

describe.current.tags("desktop");
defineMailModels();

const SHARES = [
    {
        id: 1,
        full_url: "http://localhost/dashboard/share/1/token1",
        create_date: "2026-08-04T10:00:00",
        create_uid: "Raoul",
        name: "DeepSeek API Giderleri",
    },
    {
        id: 2,
        full_url: "http://localhost/dashboard/share/2/token2",
        create_date: "2026-08-04T11:00:00",
        create_uid: "Bob",
        name: "DeepSeek API Giderleri",
    },
];

async function mountDialog({shares = SHARES} = {}) {
    onRpc("spreadsheet.dashboard.share", "action_get_dashboard_shares", () => shares);
    onRpc("spreadsheet.dashboard.share", "action_unshare", () => true);
    assignDialogTestEnv();
    await mountWithCleanup(ShareManageDialog, {
        props: {
            dashboardId: 3,
            title: "DeepSeek API Giderleri - Manage shares",
        },
    });
}

test("renders the share list", async () => {
    await mountDialog();
    expect(".modal-header").toHaveText(/Manage shares/);
    expect("tbody tr").toHaveCount(2);
    expect("tbody tr:first-child").toHaveText(/Raoul/);
    expect("tbody tr:last-child").toHaveText(/Bob/);
    expect("tbody tr:first-child").toHaveText(/dashboard\/share\/1\/token1/);
});

test("shows empty state when there are no shares", async () => {
    await mountDialog({shares: []});
    expect("tbody").toHaveCount(0);
    expect(".modal-body").toHaveText(/No shares yet/);
});

test("revoke removes the row and notifies the badge", async () => {
    let busEvents = 0;
    await mountDialog();
    getMockEnv().bus.addEventListener("dashboards-shares-updated", () => busEvents++);
    expect("tbody tr").toHaveCount(2);
    await contains(".btn-danger").click();
    expect("tbody tr").toHaveCount(1);
    expect("tbody tr").toHaveText(/Bob/);
    expect("tbody tr").toHaveText(/dashboard\/share\/2\/token2/);
    expect(busEvents).toBe(1);
});

test("copies the share link when the clipboard API is unavailable", async () => {
    // Navigator.clipboard is not exposed on non-secure origins (HTTP runboat).
    patchWithCleanup(browser.navigator.clipboard, {writeText: undefined});
    let copiedText = null;
    patchWithCleanup(browser.document, {
        execCommand(command) {
            copiedText = browser.document.querySelector("textarea").value;
            return command === "copy";
        },
    });
    await mountWithCleanup(ShareLinkCopyButton, {props: {content: SHARES[0].full_url}});
    await contains(".o_clipboard_button").click();
    expect(copiedText).toBe(SHARES[0].full_url);
});
