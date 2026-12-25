import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { FormActions, focusWasDropped } from "./FormActions"

describe("FormActions", () => {
  it("renders no alert without an error", () => {
    expect(renderToStaticMarkup(<FormActions submitLabel="Save" />)).not.toContain('role="alert"')
  })

  it("announces the save error above the buttons", () => {
    const html = renderToStaticMarkup(<FormActions submitLabel="Save" error="Couldn't save." errorKey={1} />)
    expect(html).toMatch(/<p role="alert" class="animate-save-error[^"]*">.*Couldn&#x27;t save\.<\/p>.*<button/)
  })

  it("renders the same without a secondary button", () => {
    const html = renderToStaticMarkup(<FormActions submitLabel="Save" onCancel={() => {}} isSubmitting />)
    expect(html).toMatch(/<button[^>]*disabled[^>]*>Cancel<\/button>.*Saving…<\/button><\/div>/)
    expect(html).not.toContain("whitespace-normal")
  })

  it("puts the secondary button in place of Cancel", () => {
    const html = renderToStaticMarkup(
      <FormActions submitLabel="Add" onCancel={() => {}} secondary={{ label: "Save & add another", onClick: () => {} }} />,
    )
    expect(html).not.toContain("Cancel")
    expect(html).toMatch(/type="button"[^>]*>Save &amp; add another<\/button>.*type="submit"[^>]*>Add<\/button>/)
  })

  it("says Saving… only on the button that saves", () => {
    const secondary = { label: "Save & add another", onClick: () => {} }
    const byPrimary = renderToStaticMarkup(<FormActions submitLabel="Add" isSubmitting secondary={secondary} />)
    expect(byPrimary).toMatch(/disabled[^>]*>Save &amp; add another<\/button>.*Saving…<\/button><\/div>/)
    const bySecondary = renderToStaticMarkup(<FormActions submitLabel="Add" isSubmitting secondary={{ ...secondary, busy: true }} />)
    expect(bySecondary).toMatch(/disabled[^>]*>.*Saving…<\/button>.*>Add<\/button><\/div>/)
    expect(bySecondary).not.toContain("add another")
  })

  it("restores focus only when it fell to an ancestor of Save", () => {
    const button = {} as Element
    const ancestor = { contains: (el: Element) => el === button } as Element
    const sibling = { contains: () => false } as unknown as Element
    expect(focusWasDropped(ancestor, button)).toBe(true) // body, sheet or form
    expect(focusWasDropped(null, button)).toBe(true)
    expect(focusWasDropped(sibling, button)).toBe(false) // the user moved on to a field
    expect(focusWasDropped(ancestor, null)).toBe(false)
  })
})
