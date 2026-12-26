use anchor_lang::prelude::*;

declare_id!("2aoS4fxjuds8NrN5CjWD25HMVX1A3hk8v2wBNuW9C6MA");

#[program]
pub mod efir {
    use super::*;

    pub fn register(ctx: Context<Create>, reference: [u8; 32]) -> Result<()> {
        let r = &mut ctx.accounts.record;
        let actor = ctx.accounts.actor.key();
        let peer = ctx.accounts.peer.key();
        require!(reference != [0; 32] && actor != peer, Fault::Invalid);

        r.reference = reference;
        r.reporter = actor;
        r.officer = peer;
        r.state = 1;

        emit!(Changed { reference, state: 1 });
        Ok(())
    }

    pub fn comment(ctx: Context<Update>) -> Result<()> {
        let r = &mut ctx.accounts.record;
        let actor = ctx.accounts.actor.key();
        require!((actor == r.reporter || actor == r.officer) && r.state != 4, Fault::Invalid);
        r.comments += 1;
        emit!(Changed { reference: r.reference, state: r.state });
        Ok(())
    }

    pub fn transition(ctx: Context<Update>, next: u8) -> Result<()> {
        let r = &mut ctx.accounts.record;
        require!(ctx.accounts.actor.key() == r.officer, Fault::Invalid);
        // Accepted, escalated and closed. A closed case cannot be reopened.
        require!(matches!((r.state, next), (1, 2) | (2, 3) | (2, 4) | (3, 4)), Fault::Invalid);
        r.state = next;
        emit!(Changed { reference: r.reference, state: next });
        Ok(())
    }
}

#[derive(Accounts)]
#[instruction(reference: [u8; 32])]
pub struct Create<'info> {
    #[account(mut)]
    pub actor: Signer<'info>,
    pub peer: Signer<'info>,
    #[account(init, payer = actor, space = 8 + Record::INIT_SPACE,
              seeds = [actor.key().as_ref(), reference.as_ref()], bump)]
    pub record: Account<'info, Record>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Update<'info> {
    pub actor: Signer<'info>,
    #[account(mut)]
    pub record: Account<'info, Record>,
}

#[account]
#[derive(InitSpace)]
pub struct Record {
    pub reference: [u8; 32],
    pub reporter: Pubkey,
    pub officer: Pubkey,
    pub state: u8,
    pub comments: u32,
}

#[event]
pub struct Changed {
    pub reference: [u8; 32],
    pub state: u8,
}

#[error_code]
pub enum Fault {
    #[msg("Invalid participant, reference or transition")]
    Invalid,
}
